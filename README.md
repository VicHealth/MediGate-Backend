<div align="center">
  <img src="MediGate_logo.png" alt="MediGate Logo" width="200"/>

  # 🏥 MediGate Backend

  **Orchestrator API — Express + TypeScript**

  [![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
  [![Node.js](https://img.shields.io/badge/Node.js-22-339933)](https://nodejs.org)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)](https://typescriptlang.org)
  [![Express](https://img.shields.io/badge/Express-4-000000)](https://expressjs.com)
  [![Stellar](https://img.shields.io/badge/Stellar-Soroban-7B1FA2)](https://stellar.org)

  *"Putting the keys to health data back in the hands of the patient."*

</div>

---

## 📋 Overview

The MediGate Backend is an **Express.js orchestrator service** that bridges the [MediGate Frontend](https://github.com/VicHealth/MediGate-frontend) with the [Soroban smart contracts](https://github.com/VicHealth/MediGate-contract) on the Stellar blockchain. It handles validation, contract invocation, and FHIR data transformation.

### Key Responsibilities

- **Blockchain Gateway** — Invokes Soroban smart contracts (AccessLog, Identity Registry, Access Key Manager, etc.)
- **Signature Verification** — Validates Stellar transaction signatures
- **FHIR Transformation** — Converts between FHIR R4 and internal data formats
- **Rate Limiting & Security** — Helmet, CORS, and rate limiting middleware
- **Audit Logging** — Structured logging for all operations

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or later)
- [pnpm](https://pnpm.io/) (recommended)

### Installation

```bash
pnpm install
```

### Configuration

Copy the environment template and configure:

```bash
cp .env.example .env
```

### Development

```bash
pnpm dev
```

The server starts at **`http://localhost:3001`**.

### Build & Production

```bash
pnpm build
pnpm start
```

### Run Tests

```bash
pnpm test
```

---

## 📁 API Endpoints

| Method | Endpoint | Description | Contract |
|--------|----------|-------------|----------|
| `POST` | `/api/access/log` | Log a patient-provider access event | AccessLog |
| `POST` | `/api/access/logs` | Get access logs for a patient | AccessLog |
| `GET` | `/api/access/blockchain-status` | Check blockchain connection | — |
| `POST` | `/api/auth/register` | Patient/provider registration | Identity Registry |
| `POST` | `/api/auth/recover` | SEP-30 social recovery | Identity Registry |
| `POST` | `/api/keys/grant` | Grant a time-bound access key | Access Key Manager |
| `POST` | `/api/keys/revoke` | Revoke an active key | Access Key Manager |
| `GET` | `/api/keys/active` | List active keys for a patient | Access Key Manager |
| `POST` | `/api/emergency/break-glass` | Initiate Break-Glass protocol | Break-Glass |
| `GET` | `/api/audit/logs` | Retrieve audit trail | Audit Logger |

---

## 📁 Project Structure

```
src/
├── index.ts                  # Application entry point
├── config/
│   └── index.ts              # Configuration & environment
├── controllers/
│   ├── access.controller.ts  # Access log endpoints
│   ├── audit.controller.ts   # Audit trail endpoints
│   ├── auth.controller.ts    # Authentication endpoints
│   ├── emergency.controller.ts # Break-Glass endpoints
│   ├── health.controller.ts  # Health check endpoints
│   └── keys.controller.ts    # Key management endpoints
├── middleware/
│   ├── auth.ts               # Authentication middleware
│   ├── errorHandler.ts       # Global error handler
│   └── rateLimiter.ts        # Rate limiting
├── routes/
│   └── index.ts              # Route definitions
├── services/
│   ├── access-key.service.ts # Access key business logic
│   ├── audit.service.ts      # Audit trail business logic
│   ├── break-glass.service.ts # Break-Glass business logic
│   ├── fhir.service.ts       # FHIR data transformation
│   ├── identity.service.ts   # Identity management
│   └── stellar.service.ts    # Stellar/Soroban blockchain service
├── types/
│   └── index.ts              # TypeScript type definitions
└── utils/
    ├── errors.ts             # Custom error classes
    ├── logger.ts             # Structured logging
    ├── response.ts           # Response helpers
    └── validation.ts         # Input validation
tests/
└── health.test.ts            # Health endpoint tests
```

---

## 🔗 Related Repositories

| Repository | Description |
|-----------|-------------|
| [MediGate-frontend](https://github.com/VicHealth/MediGate-frontend) | React UI |
| [MediGate-contract](https://github.com/VicHealth/MediGate-contract) | Soroban smart contracts |

---

## 🔒 Security

- **Helmet** — HTTP security headers
- **CORS** — Configured cross-origin resource sharing
- **Rate Limiting** — Prevents abuse of API endpoints
- **Input Validation** — Zod schemas for request validation
- **No PHI/PII** — The backend never stores or transmits raw medical data to the blockchain

---

## 🤝 Contributing

1. **Fork** the repository
2. **Create a feature branch:** `git checkout -b feature/amazing-feature`
3. **Commit your changes:** `git commit -m 'Add amazing feature'`
4. **Push to the branch:** `git push origin feature/amazing-feature`
5. **Open a Pull Request**

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<div align="center">
  <strong>MediGate</strong> — *Decentralizing the gateway to medical records, one key at a time.*
</div>
