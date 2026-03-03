import { gapi } from 'gapi-script';
import { MOCK_DATA } from './mockData';
import { parseSheetDate, toISODate } from '../utils/dateUtils';

const SPREADSHEET_ID = import.meta.env.VITE_SPREADSHEET_ID;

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

    // Helper to append row
    async appendRow(range, values) {
        if (this.useMock) return;

        // Check Auth
        const token = gapi.client.getToken();
        if (!token) {
            throw new Error("You must be signed in to save data. Please click 'Login' in the header.");
        }

        try {
            await gapi.client.sheets.spreadsheets.values.append({
                spreadsheetId: SPREADSHEET_ID,
                range: range,
                valueInputOption: 'USER_ENTERED',
                resource: { values: [values] }
            });
        } catch (error) {
            console.error("Error appending row:", error);
            // Improve error message
            if (error.result && error.result.error) {
                throw new Error(`Google Sheets Error: ${error.result.error.message}`);
            }
            throw error;
        }
    }

    // Helper to get values
    async getValues(range) {
        if (this.useMock) return [];
        try {
            const response = await gapi.client.sheets.spreadsheets.values.get({
                spreadsheetId: SPREADSHEET_ID,
                range: range,
            });
            const rows = response.result.values;
            if (!rows || rows.length === 0) return [];
            return rows;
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

        // Calculate Sheet Row: id (0-based index) + 2 (Header + 1-based)
        const rowNumber = id + 2;
        // Status is Column F (Index 5), Date is Column G
        const range = `${SHEETS.CLAIMS}!F${rowNumber}:G${rowNumber}`;

        const token = gapi.client.getToken();
        if (!token) throw new Error("You must be signed in to update data.");

        try {
            await gapi.client.sheets.spreadsheets.values.update({
                spreadsheetId: SPREADSHEET_ID,
                range: range,
                valueInputOption: 'USER_ENTERED',
                resource: { values: [['TRUE', submittedDate]] }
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

        const token = gapi.client.getToken();
        if (!token) throw new Error("You must be signed in to update data.");

        const row = [
            data.date || '',
            data.amount || '',
            data.mode || '',
            data.source || ''
        ];

        try {
            await gapi.client.sheets.spreadsheets.values.update({
                spreadsheetId: SPREADSHEET_ID,
                range: range,
                valueInputOption: 'USER_ENTERED',
                resource: { values: [row] }
            });
        } catch (error) {
            console.error("Error updating advance:", error);
            throw new Error("Failed to update advance.");
        }
    }

    // --- Delete Operations ---
    async _getSheetId(sheetName) {
        if (this.sheetIds && this.sheetIds[sheetName] !== undefined) return this.sheetIds[sheetName];

        const response = await gapi.client.sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
        this.sheetIds = {};
        response.result.sheets.forEach(s => this.sheetIds[s.properties.title] = s.properties.sheetId);
        return this.sheetIds[sheetName];
    }

    async deleteClaim(id) {
        if (this.useMock) return;
        const sheetId = await this._getSheetId(SHEETS.CLAIMS);
        if (sheetId === undefined) throw new Error("Could not find Claims sheet.");

        const rowIndex = id + 1;

        await gapi.client.sheets.spreadsheets.batchUpdate({
            spreadsheetId: SPREADSHEET_ID,
            resource: {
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
            }
        });
    }

    async deleteAdvanceReceived(id) {
        if (this.useMock) return;
        const sheetId = await this._getSheetId(SHEETS.RECEIVED);
        if (sheetId === undefined) throw new Error("Could not find Advances Received sheet.");

        // See deleteClaim logic
        const rowIndex = id + 1;

        await gapi.client.sheets.spreadsheets.batchUpdate({
            spreadsheetId: SPREADSHEET_ID,
            resource: {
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
            }
        });
    }
}

export const sheetsService = new GoogleSheetsService();
