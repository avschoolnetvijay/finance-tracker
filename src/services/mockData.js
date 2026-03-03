export const MOCK_DATA = {
  advancesReceived: [
    { id: 1, date: '2026-01-01', amount: 50000, mode: 'AC Pay' },
    { id: 2, date: '2026-01-05', amount: 25000, mode: 'PhonePe' },
  ],
  advancesDistributed: [
    { id: 1, date: '2026-01-02', member: 'John Doe', amount: 5000, purpose: 'Travel' },
    { id: 2, date: '2026-01-03', member: 'Jane Smith', amount: 8000, purpose: 'Equipment' },
  ],
  claims: [
    { id: 1, date: '2026-01-04', member: 'John Doe', amount: 4500, billUrl: '#', submittedToPm: true, submittedDate: '2026-01-06' },
  ],
  teamMembers: [
    { name: 'John Doe' },
    { name: 'Jane Smith' },
    { name: 'Mike Ross' }
  ]
};
