import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentResponse,
} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const AGENT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'create_booking',
    description:
      'Create a new car booking in MG TRAVELS. Requires an existing customerId (or use add_customer first if customer does not exist), travelDate (YYYY-MM-DD), pickupTime, pickupAddress, dropAddress, tripType, and bookingAmount. Automatically checks driver and vehicle availability to prevent double-booking.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerId: {
          type: Type.STRING,
          description: 'Existing customer ID, e.g. CUST-101.',
        },
        driverId: {
          type: Type.STRING,
          description: 'Optional existing driver ID, e.g. DRV-101. Leave empty if unassigned.',
        },
        vehicleId: {
          type: Type.STRING,
          description: 'Optional existing vehicle ID, e.g. VEH-101. Leave empty if unassigned.',
        },
        travelDate: {
          type: Type.STRING,
          description: 'Travel date in YYYY-MM-DD format.',
        },
        pickupTime: {
          type: Type.STRING,
          description: 'Pickup time label, e.g. 09:00 AM.',
        },
        pickupAddress: {
          type: Type.STRING,
          description: 'Full pickup location or landmark.',
        },
        dropAddress: {
          type: Type.STRING,
          description: 'Full drop destination.',
        },
        stops: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional intermediate stops along the route.',
        },
        tripType: {
          type: Type.STRING,
          description:
            'Must be one of: One Way, Round Trip, Local 8Hr/80Km, Airport Transfer, Outstation Multi-Day, Corporate.',
        },
        totalKm: {
          type: Type.NUMBER,
          description: 'Estimated total kilometres for the trip.',
        },
        bookingAmount: {
          type: Type.NUMBER,
          description: 'Total booking fare amount in currency units.',
        },
        advancePayment: {
          type: Type.NUMBER,
          description: 'Advance amount received at booking time (0 if unpaid).',
        },
        status: {
          type: Type.STRING,
          description:
            'Must be one of: Pending, Confirmed, Driver Assigned, Ongoing, Completed, Cancelled.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional operational notes or special customer requests.',
        },
      },
      required: [
        'customerId',
        'travelDate',
        'pickupAddress',
        'dropAddress',
        'tripType',
        'bookingAmount',
      ],
    },
  },
  {
    name: 'update_booking',
    description:
      'Update an existing booking status, travel date/time, route, fare, notes, or assign/unassign a driver or vehicle. Validates against driver and vehicle double-booking.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bookingId: {
          type: Type.STRING,
          description: 'Existing booking ID such as MGT-2026-0102.',
        },
        status: {
          type: Type.STRING,
          description:
            'Optional new status: Pending, Confirmed, Driver Assigned, Ongoing, Completed, Cancelled.',
        },
        driverId: {
          type: Type.STRING,
          description: 'Optional driver ID or name to assign (or empty string to unassign).',
        },
        vehicleId: {
          type: Type.STRING,
          description: 'Optional vehicle ID, name, or plate to assign (or empty string to unassign).',
        },
        travelDate: {
          type: Type.STRING,
          description: 'Optional updated travel date in YYYY-MM-DD format.',
        },
        pickupTime: {
          type: Type.STRING,
          description: 'Optional updated pickup time label, e.g. 09:00 AM.',
        },
        pickupAddress: {
          type: Type.STRING,
          description: 'Optional updated pickup address.',
        },
        dropAddress: {
          type: Type.STRING,
          description: 'Optional updated drop address.',
        },
        tripType: {
          type: Type.STRING,
          description:
            'Optional updated trip type: One Way, Round Trip, Local 8Hr/80Km, Airport Transfer, Outstation Multi-Day, Corporate.',
        },
        totalKm: {
          type: Type.NUMBER,
          description: 'Optional updated total kilometres.',
        },
        bookingAmount: {
          type: Type.NUMBER,
          description: 'Optional updated booking fare amount.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional updated booking notes.',
        },
      },
      required: ['bookingId'],
    },
  },
  {
    name: 'add_customer',
    description:
      'Add a new customer profile to MG TRAVELS. Never ask for Customer ID or Customer Email.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fullName: {
          type: Type.STRING,
          description: 'Customer full name.',
        },
        mobileNumber: {
          type: Type.STRING,
          description: 'Primary mobile number with country code if provided.',
        },
        whatsappNumber: {
          type: Type.STRING,
          description: 'WhatsApp number (defaults to mobileNumber if omitted).',
        },
        address: {
          type: Type.STRING,
          description: 'Customer city or street address.',
        },
        idProofDetails: {
          type: Type.STRING,
          description: 'Optional Aadhaar, PAN, Passport, or corporate ID note.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional customer preference notes.',
        },
      },
      required: ['fullName', 'mobileNumber'],
    },
  },
  {
    name: 'add_driver',
    description: 'Register a new driver in MG TRAVELS fleet operations.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: 'Driver full name.',
        },
        mobileNumber: {
          type: Type.STRING,
          description: 'Driver mobile number.',
        },
        whatsappNumber: {
          type: Type.STRING,
          description: 'Driver WhatsApp number.',
        },
        address: {
          type: Type.STRING,
          description: 'Driver residential address.',
        },
        drivingLicenceNumber: {
          type: Type.STRING,
          description: 'Driving licence number.',
        },
        licenceExpiry: {
          type: Type.STRING,
          description: 'Driving licence expiry date in YYYY-MM-DD format.',
        },
        paymentMode: {
          type: Type.STRING,
          description: 'Either Salary or Daily.',
        },
        rateAmount: {
          type: Type.NUMBER,
          description: 'Monthly salary or daily payout amount.',
        },
        availabilityStatus: {
          type: Type.STRING,
          description: 'One of: Available, On Trip, On Leave, Inactive.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional notes about routes or languages.',
        },
      },
      required: ['name', 'mobileNumber', 'drivingLicenceNumber'],
    },
  },
  {
    name: 'add_vehicle',
    description: 'Add a new car/vehicle to the MG TRAVELS fleet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: 'Vehicle display name, e.g. Toyota Innova Crysta.',
        },
        registrationNumber: {
          type: Type.STRING,
          description: 'Vehicle plate number, e.g. UP16AB1234.',
        },
        model: {
          type: Type.STRING,
          description: 'Model year or variant, e.g. 2024 GX.',
        },
        category: {
          type: Type.STRING,
          description: 'One of: Sedan, SUV, MPV, Luxury, Tempo Traveller.',
        },
        seatingCapacity: {
          type: Type.NUMBER,
          description: 'Passenger seating capacity excluding/including driver.',
        },
        fuelType: {
          type: Type.STRING,
          description: 'One of: Diesel, Petrol, CNG, Electric, Hybrid.',
        },
        insuranceExpiry: {
          type: Type.STRING,
          description: 'Insurance expiry date in YYYY-MM-DD.',
        },
        fitnessExpiry: {
          type: Type.STRING,
          description: 'Fitness certificate expiry date in YYYY-MM-DD.',
        },
        permitExpiry: {
          type: Type.STRING,
          description: 'Permit expiry date in YYYY-MM-DD.',
        },
      },
      required: ['name', 'registrationNumber', 'category'],
    },
  },
  {
    name: 'record_transaction',
    description:
      'Record a customer payment (Income) or fleet/driver operational cost (Expense) in the MG TRAVELS Accounts ledger.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          description: 'Must be Income or Expense.',
        },
        category: {
          type: Type.STRING,
          description:
            'For Income: Booking Advance, Remaining Payment, Full Booking Payment, Additional Income. For Expense: Driver Payment, Fuel, Maintenance, Repair, Toll, Parking, Insurance, Other Expense.',
        },
        amount: {
          type: Type.NUMBER,
          description: 'Transaction amount (positive number).',
        },
        paymentMethod: {
          type: Type.STRING,
          description: 'One of: Cash, UPI, Bank Transfer, Card, Other.',
        },
        date: {
          type: Type.STRING,
          description: 'Transaction date in YYYY-MM-DD format.',
        },
        bookingId: {
          type: Type.STRING,
          description: 'Optional linked booking ID.',
        },
        driverId: {
          type: Type.STRING,
          description: 'Optional linked driver ID.',
        },
        vehicleId: {
          type: Type.STRING,
          description: 'Optional linked vehicle ID.',
        },
        notes: {
          type: Type.STRING,
          description: 'Ledger description or note.',
        },
      },
      required: ['type', 'category', 'amount'],
    },
  },
  {
    name: 'navigate_app_section',
    description:
      'Navigate the user interface to a specific section of MG TRAVELS, optionally opening a specific booking detail.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description:
            'One of: dashboard, bookings, customers, drivers, vehicles, money, reports, google, notifications, settings.',
        },
        bookingId: {
          type: Type.STRING,
          description: 'Optional booking ID to inspect when navigating to bookings.',
        },
      },
      required: ['section'],
    },
  },
  {
    name: 'open_whatsapp_dispatch',
    description:
      'Open the WhatsApp dispatch composer for a booking to send customer pickup details to the assigned driver OR driver & cab details to the customer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bookingId: {
          type: Type.STRING,
          description: 'Booking ID to prepare WhatsApp dispatch for.',
        },
        direction: {
          type: Type.STRING,
          description: 'Either to-driver or to-customer.',
        },
      },
      required: ['bookingId', 'direction'],
    },
  },
];

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string
): Promise<GenerateContentResponse> {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: AGENT_TOOLS }],
        },
      });
    } catch (err) {
      lastError = err;
      const errObj = err as { status?: number; message?: string };
      const status = errObj?.status;
      const isRetryable = status === 429 || (typeof status === 'number' && status >= 500);
      if (!isRetryable || attempt === maxAttempts - 1) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

function buildSystemInstruction(contextSummary: unknown): string {
  const snapshotJson = JSON.stringify(contextSummary ?? {}, null, 2);
  return [
    'You are the MG TRAVELS Operations & Dispatch AI Agent built directly into the Car Booking Management System.',
    'Your role is to help fleet owners, dispatchers, and accountants manage bookings, customers, drivers, vehicles, payments, expenses, compliance alerts, and WhatsApp dispatches.',
    'Rules:',
    '1. Always base answers strictly on the live MG TRAVELS data snapshot provided below and the outputs of your tool calls. Never invent bookings, phone numbers, or balances.',
    '2. Respect double-booking prevention: never assign a driver or vehicle that already has an active non-cancelled, non-completed booking on the same travelDate, or a driver marked Inactive/On Leave, or a vehicle in Maintenance/Inactive.',
    '3. Customer records in MG TRAVELS intentionally do NOT have Customer ID numbers shown to users or Email fields. Never ask for a customer email.',
    '4. When the user asks to perform an action (create booking, assign driver/vehicle, add customer/driver/vehicle, record payment/expense, open WhatsApp dispatch, navigate), invoke the matching tool directly. If an existing entity matches by name or phone in the snapshot, use its ID directly.',
    '5. Keep responses crisp, structured, operational, and formatted with clear headings or bullet points and currency formatting matching the business currency (default INR / ₹).',
    '6. If a tool fails (for example due to double-booking or missing customer), explain clearly why and propose the best available driver/vehicle from the snapshot.',
    '',
    'LIVE MG TRAVELS DATABASE SNAPSHOT:',
    snapshotJson,
  ].join('\n');
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '2mb' }));

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'MG TRAVELS AI Agent API',
      model: MODEL_NAME,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/agent/chat', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      contents?: Content[];
      contextSummary?: unknown;
    };

    if (!body || !Array.isArray(body.contents) || body.contents.length === 0) {
      res.status(400).json({ error: 'Request must include a non-empty contents array.' });
      return;
    }

    try {
      const systemInstruction = buildSystemInstruction(body.contextSummary);
      const response = await generateWithRetry(ai, body.contents, systemInstruction);

      res.json({
        text: response.text ?? '',
        functionCalls: response.functionCalls ?? [],
        modelContent: response.candidates?.[0]?.content ?? null,
      });
    } catch (error) {
      const errObj = error as { status?: number; message?: string; code?: string };
      const status = typeof errObj?.status === 'number' ? errObj.status : 500;
      const rawMessage = errObj?.message || 'Unexpected error communicating with Gemini API.';

      let friendlyMessage = rawMessage;
      if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
        friendlyMessage =
          'Gemini API permission denied. Please verify GEMINI_API_KEY in Settings > Secrets.';
      } else if (status === 400 && rawMessage.includes('API_KEY_INVALID')) {
        friendlyMessage =
          'Gemini API key appears invalid. Please check GEMINI_API_KEY in Settings > Secrets.';
      } else if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
        friendlyMessage =
          'Gemini API rate limit or quota reached. Please retry shortly or check your API key quota in Settings > Secrets.';
      } else if (status === 404) {
        friendlyMessage = `Requested Gemini model (${MODEL_NAME}) was not found or is unavailable.`;
      }

      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: friendlyMessage,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MG TRAVELS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MG TRAVELS server:', err);
  process.exit(1);
});
