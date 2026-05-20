import { gapi } from 'gapi-script';
import { MOCK_DATA } from './mockData';
import { parseSheetDate, toISODate } from '../utils/dateUtils';

const SPREADSHEET_ID = import.meta.env.VITE_SPREADSHEET_ID;
const BASE_URL = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}`;

const CLAIMS_SHEET_KEY = 'active_claims_sheet';
const CLAIMS_SHEETS = {
    DEFAULT: 'Claims',
    VIJAY: 'Claims_Vijay'
};

// Read initial state from localStorage
const getStoredClaimsSheet = () => {
    const stored = localStorage.getItem(CLAIMS_SHEET_KEY);
    return stored === CLAIMS_SHEETS.VIJAY ? CLAIMS_SHEETS.VIJAY : CLAIMS_SHEETS.DEFAULT;
};

const SHEETS = {
    RECEIVED: 'Advances_Received',
    DISTRIBUTED: 'Advances_Distributed',
    DISTRIBUTED_VIJAY: 'Advances_Distributed_Vijay',
    CLAIMS: getStoredClaimsSheet(),
    MEMBERS: 'Team_Members'
};

// UUID column positions (0-indexed) for each sheet type
const UUID_COLUMNS = {
    RECEIVED: 4,      // Column E (Date, Amount, Mode, Source, UUID)
    DISTRIBUTED: 5,   // Column F (Date, Member, Amount, Purpose, Mode, UUID)
    CLAIMS: 7,        // Column H (Date, Member, Amount, Details, Bill, Status, SubmittedDate, UUID)
    MEMBERS: 1         // Column B (Name, UUID)
};

class GoogleSheetsService {
    constructor() {
        this.useMock = false; // Set to false for production
        this.isInitialized = false;
        this.sheetIds = null;
    }

    // --- UUID Generation ---
    _generateUUID() {
        // Use crypto.randomUUID if available, otherwise fallback
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        // Fallback for older browsers
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    // Helper: get current access token
    _getAccessToken() {
        if (!gapi || !gapi.client) return null;
        const token = gapi.client.getToken();
        return token ? token.access_token : null;
    }

    // Helper: make authenticated fetch request to Google Sheets REST API
    async _request(url, options = {}) {
        const accessToken = this._getAccessToken();
        if (!accessToken) {
            console.warn('No access token available. Please sign in first.');
            return null;
        }

        const defaultHeaders = {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        };

        const response = await fetch(url, {
            ...options,
            headers: {
                ...defaultHeaders,
                ...(options.headers || {}),
            },
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('Google Sheets API Error:', response.status, errorData);
            throw new Error(errorData?.error?.message || `Request failed with status ${response.status}`);
        }

        return response.json();
    }

    // Helper to append row
    async appendRow(range, values) {
        if (this.useMock) return;

        const accessToken = this._getAccessToken();
        if (!accessToken) {
            throw new Error("You must be signed in to save data. Please click 'Login' in the header.");
        }

        const encodedRange = encodeURIComponent(range);
        const url = `${BASE_URL}/values/${encodedRange}:append?valueInputOption=USER_ENTERED`;

        try {
            await this._request(url, {
                method: 'POST',
                body: JSON.stringify({ values: [values] }),
            });
        } catch (error) {
            console.error("Error appending row:", error);
            throw error;
        }
    }

    // Helper to append multiple rows
    async appendRows(range, arrayOfRows) {
        if (this.useMock) return;

        const accessToken = this._getAccessToken();
        if (!accessToken) {
            throw new Error("You must be signed in to save data.");
        }

        const encodedRange = encodeURIComponent(range);
        const url = `${BASE_URL}/values/${encodedRange}:append?valueInputOption=USER_ENTERED`;

        try {
            await this._request(url, {
                method: 'POST',
                body: JSON.stringify({ values: arrayOfRows }),
            });
        } catch (error) {
            console.error("Error appending multiple rows:", error);
            throw error;
        }
    }

    // Helper to get values
    async getValues(range) {
        if (this.useMock) return [];

        const accessToken = this._getAccessToken();
        if (!accessToken) {
            console.warn('Not signed in. Skipping data fetch.');
            return [];
        }

        const encodedRange = encodeURIComponent(range);
        const url = `${BASE_URL}/values/${encodedRange}`;

        try {
            const data = await this._request(url);
            if (!data || !data.values || data.values.length === 0) return [];
            return data.values;
        } catch (error) {
            console.error("Error fetching values:", error);
            return [];
        }
    }

    // --- Find Row By UUID ---
    // Searches a sheet for a row with matching UUID at the specified column index
    // Returns the 1-based row number (including header), or null if not found
    async _findRowByUUID(sheetName, uuid, uuidColIndex) {
        if (!uuid) return null;

        const rows = await this.getValues(`${sheetName}!A2:Z`);
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (row[uuidColIndex] === uuid) {
                return i + 2; // +2: skip header (row 1) and convert 0-index to 1-index
            }
        }
        return null;
    }

    // --- Update a specific cell range by row number ---
    async _updateRow(range, values) {
        const accessToken = this._getAccessToken();
        if (!accessToken) throw new Error("You must be signed in to update data.");

        const encodedRange = encodeURIComponent(range);
        const url = `${BASE_URL}/values/${encodedRange}?valueInputOption=USER_ENTERED`;

        await this._request(url, {
            method: 'PUT',
            body: JSON.stringify({ values: [values] }),
        });
    }

    // --- Delete a row by row index ---
    async _deleteRow(sheetName, rowIndex) {
        const sheetId = await this._getSheetId(sheetName);
        if (sheetId === undefined) throw new Error(`Could not find ${sheetName} sheet.`);

        const url = `${BASE_URL}:batchUpdate`;
        await this._request(url, {
            method: 'POST',
            body: JSON.stringify({
                requests: [{
                    deleteDimension: {
                        range: {
                            sheetId: sheetId,
                            dimension: 'ROWS',
                            startIndex: rowIndex,
                            endIndex: rowIndex + 1
                        }
                    }
                }]
            }),
        });
    }

    // --- Advances Received ---
    async getAdvancesReceived() {
        if (this.useMock) return Promise.resolve(MOCK_DATA.advancesReceived);

        // Skip header row
        const rows = await this.getValues(`${SHEETS.RECEIVED}!A2:Z`);
        return rows.map((row, index) => ({
            id: row[UUID_COLUMNS.RECEIVED] || `idx_${index}`, // Use UUID if exists, else fallback
            _rowIndex: index, // Keep row index as backup
            date: toISODate(parseSheetDate(row[0])) || row[0],
            amount: row[1] || '',
            mode: row[2] || '',
            source: row[3] || ''
        }));
    }

    async addAdvanceReceived(data) {
        if (this.useMock) return Promise.resolve(data);
        const uuid = this._generateUUID();
        const row = [
            data.date || '',
            data.amount || '',
            data.mode || '',
            data.source || '',
            uuid
        ];
        await this.appendRow(`${SHEETS.RECEIVED}!A:A`, row);
    }

    // --- Advances Distributed ---
    async getAdvancesDistributed() {
        if (this.useMock) return Promise.resolve(MOCK_DATA.advancesDistributed);

        const mapRows = (rows, sheetName) => {
            return rows.map((row, index) => ({
                id: row[UUID_COLUMNS.DISTRIBUTED] || `idx_${sheetName}_${index}`,
                _rowIndex: index,
                _sheetName: sheetName,
                date: toISODate(parseSheetDate(row[0])) || row[0],
                member: row[1] || '',
                amount: row[2] || '',
                purpose: row[3] || '',
                mode: row[4] || ''
            }));
        };

        if (SHEETS.CLAIMS === CLAIMS_SHEETS.DEFAULT) {
            const [rows1, rows2] = await Promise.all([
                this.getValues(`${SHEETS.DISTRIBUTED}!A2:Z`),
                this.getValues(`${SHEETS.DISTRIBUTED_VIJAY}!A2:Z`)
            ]);
            const data1 = mapRows(rows1, SHEETS.DISTRIBUTED);
            const data2 = mapRows(rows2, SHEETS.DISTRIBUTED_VIJAY);
            return [...data1, ...data2];
        } else {
            const rows = await this.getValues(`${SHEETS.DISTRIBUTED_VIJAY}!A2:Z`);
            return mapRows(rows, SHEETS.DISTRIBUTED_VIJAY);
        }
    }

    async addAdvanceDistributed(data) {
        if (this.useMock) return;
        const uuid = this._generateUUID();
        const row = [
            data.date || '',
            data.member || '',
            data.amount || '',
            data.purpose || '',
            data.mode || '',
            uuid
        ];
        const targetSheet = SHEETS.CLAIMS === CLAIMS_SHEETS.DEFAULT ? SHEETS.DISTRIBUTED : SHEETS.DISTRIBUTED_VIJAY;
        await this.appendRow(`${targetSheet}!A:A`, row);
    }

    // --- Claims ---
    async getClaims() {
        if (this.useMock) return Promise.resolve(MOCK_DATA.claims);

        const rows = await this.getValues(`${SHEETS.CLAIMS}!A2:Z`);
        return rows.map((row, index) => ({
            id: row[UUID_COLUMNS.CLAIMS] || `idx_${index}`,
            _rowIndex: index,
            date: toISODate(parseSheetDate(row[0])) || row[0],
            member: row[1] || '',
            amount: row[2] || '',
            details: row[3] || '',
            billUrl: row[4] || '',
            submittedToPm: row[5] === 'TRUE',
            submittedDate: toISODate(parseSheetDate(row[6])) || '',
            projectName: row[8] || ''
        }));
    }

    async addClaim(data) {
        if (this.useMock) return;
        const uuid = this._generateUUID();
        const row = [
            data.date || '',
            data.member || '',
            data.amount || '',
            data.details || '',
            data.billUrl || '',
            data.submittedToPm ? 'TRUE' : 'FALSE',
            data.submittedDate || '',
            uuid,
            data.projectName || ''
        ];
        await this.appendRow(`${SHEETS.CLAIMS}!A:A`, row);
    }

    async addClaims(dataArray) {
        if (this.useMock) return;
        const rows = dataArray.map(data => {
            const uuid = this._generateUUID();
            return [
                data.date || '',
                data.member || '',
                data.amount || '',
                data.details || '',
                data.billUrl || '',
                data.submittedToPm ? 'TRUE' : 'FALSE',
                data.submittedDate || '',
                uuid,
                data.projectName || ''
            ];
        });
        await this.appendRows(`${SHEETS.CLAIMS}!A:A`, rows);
    }

    // --- Team Members ---
    async getTeamMembers() {
        if (this.useMock) return Promise.resolve(MOCK_DATA.teamMembers);

        const rows = await this.getValues(`${SHEETS.MEMBERS}!A2:Z`);
        const uniqueNames = new Set();
        const members = [];

        rows.forEach((row, index) => {
            const name = (row[0] || '').trim();
            if (name && !uniqueNames.has(name)) {
                uniqueNames.add(name);
                members.push({
                    id: row[UUID_COLUMNS.MEMBERS] || `idx_${index}`,
                    _rowIndex: index,
                    name: name
                });
            }
        });

        return members;
    }

    async addTeamMember(name) {
        if (this.useMock) return;
        const uuid = this._generateUUID();
        await this.appendRow(`${SHEETS.MEMBERS}!A:A`, [name || '', uuid]);
    }

    // --- Update Operations (UUID-aware) ---
    async updateClaimStatus(id, submittedDate) {
        if (this.useMock) return;

        let rowNumber;

        if (typeof id === 'string' && !id.startsWith('idx_')) {
            // UUID-based lookup
            rowNumber = await this._findRowByUUID(SHEETS.CLAIMS, id, UUID_COLUMNS.CLAIMS);
        }

        if (!rowNumber) {
            // Fallback: extract index from 'idx_N' or use as number
            const idx = typeof id === 'string' && id.startsWith('idx_') ? parseInt(id.replace('idx_', ''), 10) : id;
            rowNumber = idx + 2;
        }

        const range = `${SHEETS.CLAIMS}!F${rowNumber}:G${rowNumber}`;
        try {
            await this._updateRow(range, ['TRUE', submittedDate]);
        } catch (error) {
            console.error("Error updating claim:", error);
            throw new Error("Failed to update claim status.");
        }
    }

    async updateAdvanceReceived(id, data) {
        if (this.useMock) return;

        let rowNumber;

        if (typeof id === 'string' && !id.startsWith('idx_')) {
            rowNumber = await this._findRowByUUID(SHEETS.RECEIVED, id, UUID_COLUMNS.RECEIVED);
        }

        if (!rowNumber) {
            const idx = typeof id === 'string' && id.startsWith('idx_') ? parseInt(id.replace('idx_', ''), 10) : id;
            rowNumber = idx + 2;
        }

        const row = [
            data.date || '',
            data.amount || '',
            data.mode || '',
            data.source || ''
        ];

        const range = `${SHEETS.RECEIVED}!A${rowNumber}:D${rowNumber}`;
        try {
            await this._updateRow(range, row);
        } catch (error) {
            console.error("Error updating advance:", error);
            throw new Error("Failed to update advance.");
        }
    }

    async updateAdvanceDistributed(id, data) {
        if (this.useMock) return;

        let rowNumber;
        let targetSheet = SHEETS.DISTRIBUTED;

        if (typeof id === 'string' && !id.startsWith('idx_')) {
            rowNumber = await this._findRowByUUID(SHEETS.DISTRIBUTED, id, UUID_COLUMNS.DISTRIBUTED);
            if (!rowNumber) {
                rowNumber = await this._findRowByUUID(SHEETS.DISTRIBUTED_VIJAY, id, UUID_COLUMNS.DISTRIBUTED);
                if (rowNumber) targetSheet = SHEETS.DISTRIBUTED_VIJAY;
            }
        }

        if (!rowNumber) {
            if (typeof id === 'string' && id.startsWith(`idx_${SHEETS.DISTRIBUTED_VIJAY}_`)) {
                const idx = parseInt(id.replace(`idx_${SHEETS.DISTRIBUTED_VIJAY}_`, ''), 10);
                rowNumber = idx + 2;
                targetSheet = SHEETS.DISTRIBUTED_VIJAY;
            } else if (typeof id === 'string' && id.startsWith(`idx_${SHEETS.DISTRIBUTED}_`)) {
                const idx = parseInt(id.replace(`idx_${SHEETS.DISTRIBUTED}_`, ''), 10);
                rowNumber = idx + 2;
                targetSheet = SHEETS.DISTRIBUTED;
            } else if (typeof id === 'string' && id.startsWith('idx_')) {
                const idx = parseInt(id.replace('idx_', ''), 10);
                rowNumber = idx + 2;
                targetSheet = SHEETS.CLAIMS === CLAIMS_SHEETS.DEFAULT ? SHEETS.DISTRIBUTED : SHEETS.DISTRIBUTED_VIJAY;
            } else {
                rowNumber = id + 2;
                targetSheet = SHEETS.CLAIMS === CLAIMS_SHEETS.DEFAULT ? SHEETS.DISTRIBUTED : SHEETS.DISTRIBUTED_VIJAY;
            }
        }

        const row = [
            data.date || '',
            data.member || '',
            data.amount || '',
            data.purpose || '',
            data.mode || ''
        ];

        const range = `${targetSheet}!A${rowNumber}:E${rowNumber}`;
        try {
            await this._updateRow(range, row);
        } catch (error) {
            console.error("Error updating distributed advance:", error);
            throw new Error("Failed to update distributed advance.");
        }
    }

    // --- Delete Operations (UUID-aware) ---
    async _getSheetId(sheetName) {
        if (this.sheetIds && this.sheetIds[sheetName] !== undefined) return this.sheetIds[sheetName];

        const url = `${BASE_URL}?fields=sheets.properties`;
        const data = await this._request(url);
        this.sheetIds = {};
        if (data && data.sheets) {
            data.sheets.forEach(s => this.sheetIds[s.properties.title] = s.properties.sheetId);
        }
        return this.sheetIds[sheetName];
    }

    async deleteClaim(id) {
        if (this.useMock) return;

        let rowNumber;

        if (typeof id === 'string' && !id.startsWith('idx_')) {
            rowNumber = await this._findRowByUUID(SHEETS.CLAIMS, id, UUID_COLUMNS.CLAIMS);
        }

        if (!rowNumber) {
            const idx = typeof id === 'string' && id.startsWith('idx_') ? parseInt(id.replace('idx_', ''), 10) : id;
            rowNumber = idx + 2; // +2 for header + 0-index
        }

        const rowIndex = rowNumber - 1; // batchUpdate uses 0-based index
        await this._deleteRow(SHEETS.CLAIMS, rowIndex);
    }

    async deleteAdvanceReceived(id) {
        if (this.useMock) return;

        let rowNumber;

        if (typeof id === 'string' && !id.startsWith('idx_')) {
            rowNumber = await this._findRowByUUID(SHEETS.RECEIVED, id, UUID_COLUMNS.RECEIVED);
        }

        if (!rowNumber) {
            const idx = typeof id === 'string' && id.startsWith('idx_') ? parseInt(id.replace('idx_', ''), 10) : id;
            rowNumber = idx + 2;
        }

        const rowIndex = rowNumber - 1;
        await this._deleteRow(SHEETS.RECEIVED, rowIndex);
    }

    async deleteAdvanceDistributed(id) {
        if (this.useMock) return;

        let rowNumber;
        let targetSheet = SHEETS.DISTRIBUTED;

        if (typeof id === 'string' && !id.startsWith('idx_')) {
            rowNumber = await this._findRowByUUID(SHEETS.DISTRIBUTED, id, UUID_COLUMNS.DISTRIBUTED);
            if (!rowNumber) {
                rowNumber = await this._findRowByUUID(SHEETS.DISTRIBUTED_VIJAY, id, UUID_COLUMNS.DISTRIBUTED);
                if (rowNumber) targetSheet = SHEETS.DISTRIBUTED_VIJAY;
            }
        }

        if (!rowNumber) {
            if (typeof id === 'string' && id.startsWith(`idx_${SHEETS.DISTRIBUTED_VIJAY}_`)) {
                const idx = parseInt(id.replace(`idx_${SHEETS.DISTRIBUTED_VIJAY}_`, ''), 10);
                rowNumber = idx + 2;
                targetSheet = SHEETS.DISTRIBUTED_VIJAY;
            } else if (typeof id === 'string' && id.startsWith(`idx_${SHEETS.DISTRIBUTED}_`)) {
                const idx = parseInt(id.replace(`idx_${SHEETS.DISTRIBUTED}_`, ''), 10);
                rowNumber = idx + 2;
                targetSheet = SHEETS.DISTRIBUTED;
            } else if (typeof id === 'string' && id.startsWith('idx_')) {
                const idx = parseInt(id.replace('idx_', ''), 10);
                rowNumber = idx + 2;
                targetSheet = SHEETS.CLAIMS === CLAIMS_SHEETS.DEFAULT ? SHEETS.DISTRIBUTED : SHEETS.DISTRIBUTED_VIJAY;
            } else {
                rowNumber = id + 2;
                targetSheet = SHEETS.CLAIMS === CLAIMS_SHEETS.DEFAULT ? SHEETS.DISTRIBUTED : SHEETS.DISTRIBUTED_VIJAY;
            }
        }

        const rowIndex = rowNumber - 1;
        await this._deleteRow(targetSheet, rowIndex);
    }

    // --- Claims Sheet Toggle ---
    setClaimsSheet(sheetName) {
        SHEETS.CLAIMS = sheetName;
        localStorage.setItem(CLAIMS_SHEET_KEY, sheetName);
        this.sheetIds = null; // Clear cached sheet IDs
        window.dispatchEvent(new Event('claims_sheet_change'));
    }

    getActiveClaimsSheet() {
        return SHEETS.CLAIMS;
    }

    // --- Google Drive Backup ---
    async createBackup() {
        if (this.useMock) throw new Error("Cannot backup in mock mode.");

        const accessToken = this._getAccessToken();
        if (!accessToken) {
            throw new Error("You must be signed in to create a backup.");
        }

        const dateStamp = new Date().toISOString().split('T')[0];
        const backupName = `Finance_Tracker_Backup_${dateStamp}`;
        const url = `https://www.googleapis.com/drive/v3/files/${SPREADSHEET_ID}/copy`;

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: backupName
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('Drive API Error:', response.status, errorData);
            throw new Error(errorData?.error?.message || `Backup failed with status ${response.status}`);
        }

        return response.json();
    }
}

export { CLAIMS_SHEETS };
export const sheetsService = new GoogleSheetsService();
