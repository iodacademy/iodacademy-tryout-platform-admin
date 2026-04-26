export const DUMMY_TRANSACTIONS = [
  {
    id: "TRX-2604-0001",
    userId: "usr-001",
    userName: "Budi Santoso",
    userEmail: "budi@example.com",
    itemType: "package",
    itemName: "Paket Diamond CPNS",
    amount: 149000,
    date: "2026-04-24T10:15:00",
    status: "success",
    paymentMethod: "qris",
    webhookPayload: {
      "transaction_time": "2026-04-24 10:15:00",
      "transaction_status": "settlement",
      "transaction_id": "9aed5972-5b0a-48dc-8e81-dbbe088a531e",
      "status_message": "midtrans payment notification",
      "status_code": "200",
      "signature_key": "dummy_signature_key",
      "payment_type": "qris",
      "order_id": "TRX-2604-0001",
      "merchant_id": "G000000000",
      "gross_amount": "149000.00",
      "fraud_status": "accept",
      "currency": "IDR",
      "acquirer": "gopay"
    }
  },
  {
    id: "TRX-2604-0002",
    userId: "usr-005",
    userName: "Siti Aminah",
    userEmail: "siti@example.com",
    itemType: "event",
    itemName: "Tryout Akbar BUMN 2026",
    amount: 25000,
    date: "2026-04-24T09:30:00",
    status: "pending",
    paymentMethod: "bank_transfer",
    webhookPayload: {
      "transaction_time": "2026-04-24 09:30:00",
      "transaction_status": "pending",
      "transaction_id": "1b9a2d3c-4e5f-6g7h-8i9j-0k1l2m3n4o5p",
      "status_message": "midtrans payment notification",
      "status_code": "201",
      "payment_type": "bank_transfer",
      "order_id": "TRX-2604-0002",
      "merchant_id": "G000000000",
      "gross_amount": "25000.00",
      "fraud_status": "accept",
      "currency": "IDR",
      "va_numbers": [
        {
          "va_number": "12345678901",
          "bank": "bca"
        }
      ]
    }
  },
  {
    id: "TRX-2604-0003",
    userId: "usr-008",
    userName: "Andi Saputra",
    userEmail: "andi@example.com",
    itemType: "package",
    itemName: "Paket Gold UTBK",
    amount: 99000,
    date: "2026-04-23T14:20:00",
    status: "failed",
    paymentMethod: "echannel",
    webhookPayload: {
      "transaction_time": "2026-04-23 14:20:00",
      "transaction_status": "deny",
      "transaction_id": "abcdef12-3456-7890-abcd-ef1234567890",
      "status_message": "midtrans payment notification",
      "status_code": "202",
      "payment_type": "echannel",
      "order_id": "TRX-2604-0003",
      "merchant_id": "G000000000",
      "gross_amount": "99000.00",
      "fraud_status": "deny",
      "currency": "IDR"
    }
  },
  {
    id: "TRX-2604-0004",
    userId: "usr-012",
    userName: "Dewi Lestari",
    userEmail: "dewi@example.com",
    itemType: "event",
    itemName: "Tryout Akbar Kedinasan",
    amount: 35000,
    date: "2026-04-22T08:10:00",
    status: "success",
    paymentMethod: "cstore",
    webhookPayload: {
      "transaction_time": "2026-04-22 08:10:00",
      "transaction_status": "settlement",
      "transaction_id": "zxcvbnm1-2345-6789-qwer-tyuiop098765",
      "status_message": "midtrans payment notification",
      "status_code": "200",
      "payment_type": "cstore",
      "order_id": "TRX-2604-0004",
      "merchant_id": "G000000000",
      "gross_amount": "35000.00",
      "fraud_status": "accept",
      "currency": "IDR",
      "store": "indomaret"
    }
  },
  {
    id: "TRX-2604-0005",
    userId: "usr-003",
    userName: "Rina Nose",
    userEmail: "rina@example.com",
    itemType: "package",
    itemName: "Paket Silver PPPK",
    amount: 49000,
    date: "2026-04-21T18:45:00",
    status: "expired",
    paymentMethod: "bank_transfer",
    webhookPayload: {
      "transaction_time": "2026-04-21 18:45:00",
      "transaction_status": "expire",
      "transaction_id": "qweasd12-3456-zxcv-bnmg-hjkl90876543",
      "status_message": "midtrans payment notification",
      "status_code": "407",
      "payment_type": "bank_transfer",
      "order_id": "TRX-2604-0005",
      "merchant_id": "G000000000",
      "gross_amount": "49000.00",
      "fraud_status": "accept",
      "currency": "IDR"
    }
  }
];
