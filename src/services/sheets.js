import { gapi } from 'gapi-script';
import { MOCK_DATA } from './mockData';
import { parseSheetDate, toISODate } from '../utils/dateUtils';

const SPREADSHEET_ID = import.meta.env.VITE_SPREADSHEET_ID;
const BASE_URL = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}`;

const SHEETS = {
    RECEIVED: 'Advances_Received',
    DISTRIBUTED: 'Advances_Distributed',
    CLAIMS: 'Claims',
    MEMBERS: 'Team_Members'
};

class GoogleSheetsService {
    constructor() {
        this.useMock = false; // Set to false for production
        this.isInitialized = false;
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

    // --- Advances Received ---
    async getAdvancesReceived() {
        if (this.useMock) return Promise.resolve(MOCK_DATA.advancesReceived);

        // Skip header row
        const rows = await this.getValues(`${SHEETS.RECEIVED}!A2:Z`);
        return rows.map((row, index) => ({
            id: index,
            date: toISODate(parseSheetDate(row[0])) || row[0], // Normalize to YYYY-MM-DD
            amount: row[1] || '',
            mode: row[2] || '',
            source: row[3] || '' // New Column: Received From
        }));
    }

    async addAdvanceReceived(data) {
        if (this.useMock) return Promise.resolve(data);
        // Ensure strictly 4 columns [Date, Amount, Mode, Source]
        const row = [
            data.date || '',
            data.amount || '',
            data.mode || '',
            data.source || '' // New Field
        ];
        await this.appendRow(`${SHEETS.RECEIVED}!A:A`, row);
    }

    // --- Advances Distributed ---
    async getAdvancesDistributed() {
        if (this.useMock) return Promise.resolve(MOCK_DATA.advancesDistributed);

        const rows = await this.getValues(`${SHEETS.DISTRIBUTED}!A2:Z`);
        return rows.map((row, index) => ({
            id: index,
            date: toISODate(parseSheetDate(row[0])) || row[0],
            member: row[1] || '',
            amount: row[2] || '',
            purpose: row[3] || '',
            mode: row[4] || '' // New Column
        }));
    }

    async addAdvanceDistributed(data) {
        if (this.useMock) return;
        // [Date, Member, Amount, Purpose, Mode]
        const row = [
            data.date || '',
            data.member || '',
            data.amount || '',
            data.purpose || '',
            data.mode || '' // New Field
        ];
        await this.appendRow(`${SHEETS.DISTRIBUTED}!A:A`, row);
    }

    // --- Claims ---
    async getClaims() {
        if (this.useMock) return Promise.resolve(MOCK_DATA.claims);

        const rows = await this.getValues(`${SHEETS.CLAIMS}!A2:Z`);
        return rows.map((row, index) => ({
            id: index,
            date: toISODate(parseSheetDate(row[0])) || row[0],
            member: row[1] || '',
            amount: row[2] || '',
            details: row[3] || '', // New Column
            billUrl: row[4] || '',
            submittedToPm: row[5] === 'TRUE',
            submittedDate: toISODate(parseSheetDate(row[6])) || ''
        }));
    }

    async addClaim(data) {
        if (this.useMock) return;
        // New Structure: [Date, Member, Amount, Details, Bill, Status, Date]
        const row = [
            data.date || '',
            data.member || '',
            data.amount || '',
            data.details || '', // New
            data.billUrl || '',
            data.submittedToPm ? 'TRUE' : 'FALSE',
            data.submittedDate || ''
        ];
        await this.appendRow(`${SHEETS.CLAIMS}!A:A`, row);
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
                    id: index,
                    name: name
                });
            }
        });

        return members;
    }

    async addTeamMember(name) {
        if (this.useMock) return;
        await this.appendRow(`${SHEETS.MEMBERS}!A:A`, [name || '']);
    }

    // --- Update Operations ---
    async updateClaimStatus(id, submittedDate) {
        if (this.useMock) return;

        const rowNumber = id + 2;
        const range = `${SHEETS.CLAIMS}!F${rowNumber}:G${rowNumber}`;

        const accessToken = this._getAccessToken();
        if (!accessToken) throw new Error("You must be signed in to update data.");

        const encodedRange = encodeURIComponent(range);
        const url = `${BASE_URL}/values/${encodedRange}?valueInputOption=USER_ENTERED`;

        try {
            await this._request(url, {
                method: 'PUT',
                body: JSON.stringify({ values: [['TRUE', submittedDate]] }),
            });
        } catch (error) {
            console.error("Error updating claim:", error);
            throw new Error("Failed to update claim status.");
        }
    }

    async updateAdvanceReceived(id, data) {
        if (this.useMock) return;

        const rowNumber = id + 2;
        const range = `${SHEETS.RECEIVED}!A${rowNumber}:D${rowNumber}`;

        const accessToken = this._getAccessToken();
        if (!accessToken) throw new Error("You must be signed in to update data.");

        const row = [
            data.date || '',
            data.amount || '',
            data.mode || '',
            data.source || ''
        ];

        const encodedRange = encodeURIComponent(range);
        const url = `${BASE_URL}/values/${encodedRange}?valueInputOption=USER_ENTERED`;

        try {
            await this._request(url, {
                method: 'PUT',
                body: JSON.stringify({ values: [row] }),
            });
        } catch (error) {
            console.error("Error updating advance:", error);
            throw new Error("Failed to update advance.");
        }
    }

    // --- Delete Operations ---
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
        const sheetId = await this._getSheetId(SHEETS.CLAIMS);
        if (sheetId === undefined) throw new Error("Could not find Claims sheet.");

        const rowIndex = id + 1;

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

    async deleteAdvanceReceived(id) {
        if (this.useMock) return;
        const sheetId = await this._getSheetId(SHEETS.RECEIVED);
        if (sheetId === undefined) throw new Error("Could not find Advances Received sheet.");

        const rowIndex = id + 1;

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
}

export const sheetsService = new GoogleSheetsService();
