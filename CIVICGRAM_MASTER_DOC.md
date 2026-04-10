# CivicGram: Master Project Document
## A Scalable AI-Powered Ecosystem for Verified Civic Engagement

**Authors**: Shan Neeraj, Rahul Nambiyar, Rithish  
**Project Role**: Core Development & Technical Documentation

---

### 1. Executive Summary
CivicGram is a next-generation decentralized reporting platform designed to bridge the structural gap between urban residents and municipal authorities. By integrating real-time geospatial intelligence with a dual-layered AI verification engine, CivicGram ensures that civic issues—ranging from infrastructure failure to sanitation concerns—are authenticated, transparently tracked, and efficiently resolved. 

The platform leverages a modern cloud-native stack (Appwrite BaaS) and an edge-centric React frontend to provide a low-latency, "Premium Glassmorphic" user experience. With a structured municipal routing engine covering over 70 Indian cities, CivicGram provides a scalable solution for urban accountability and municipal response optimization.

---

### 2. Project Vision & Problem Statement
#### 2.1 The Urban Accountability Crisis
Modern smart cities often lack a "Single Source of Truth" for civic maintenance. Traditional complaint portals are frequently plagued by:
- **Data Fragmentation**: Reports are scattered across multiple non-integrated channels.
- **Lack of Verification**: High volume of "spam" or low-quality reports overwhelms administrative resources.
- **Opacity**: Citizens often lose sight of their report status after submission.

#### 2.2 The CivicGram Pillars
- **Verification**: Leveraging AI to validate reports at the point of entry.
- **Accountability**: Real-time status updates and public-facing audit trails.
- **Inclusion**: Gamified engagement (Upvoting, Feed) to encourage community participation.

---

### 3. System Architecture
#### 3.1 Technology Stack
- **Frontend**: React 18 (Vite), Tailwind CSS 4, Framer Motion (Animations), Lucide React (Icons).
- **Backend-as-a-Service (BaaS)**: Appwrite (Authentication, Database, Storage).
- **AI Engine**: Hugging Face Inference API (`Qwen/Qwen2.5-72B-Instruct`).
- **Maps & Geospatial**: Leaflet.js with Heatmap layers.

#### 3.2 Backend Infrastructure (Appwrite)
CivicGram utilizes a serverless architecture:
- **Authentication**: JWT-based session management with Google OAuth integration.
- **Databases**: NoSQL-style collections:
    - `Issues`: Stores report metadata, coordinates, and status.
    - `Comments`: Engagement layer for community discussion.
    - `Admins`: Permission-based access control for municipal authorities.
    - `Municipalities`: Directory of 70+ Urban Local Bodies (ULBs).
- **Storage**: Secure buckets for high-resolution civic snapshots (JPEG/PNG/WebP).

---

### 4. Data Models & Schema
#### 4.1 Issue Model
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | String | Unique Identifier |
| `title` | String | AI-generated professional title |
| `description` | String | User-provided context |
| `category` | Enum | Roads, Garbage, Water, Safety, Power, Parks, Other |
| `status` | Enum | REPORTED, VERIFIED, IN_PROGRESS, RESOLVED |
| `priority` | Enum | CRITICAL, HIGH, MEDIUM, LOW |
| `trust_score` | Float | 0.0 - 1.0 (AI Confidence) |
| `latitude/longitude`| Float | GPS Coordinates |
| `is_verified` | Boolean | True if AI validates the report |

#### 4.2 Admin & Municipality Model
- **AdminUser**: Supports a hierarchical permission model (`super`, `approved`, `pending`).
- **Municipality**: Maps cities to specific zones, contact points, and pincodes (e.g., Greater Chennai Corporation → 600001).

---

### 5. AI Verification Engine
One of CivicGram's core innovations is its **Dual-Layered Verification Engine**:

#### 5.1 Phase 1: Browser-Side Pixel Analysis
Before calling any external API, the frontend performs a rapid analysis using the Canvas API:
- **Color Histograms**: Identifying urban tones (Gray = Asphalt/Concrete, Brown = Debris).
- **Brightness Levels**: Detecting night/day conditions for safety issues.
- **Vegetation Detection**: Identifying green pixel density for park maintenance.

#### 5.2 Phase 2: Contextual LLM Verification
The pixel data, user description, and location hint are sent to the Hugging Face Inference model. The AI evaluates:
1. **Consistency**: Does the photo's color profile match the description? (e.g., "Water Leak" should show blue/dark tones).
2. **Plausibility**: Is the description nonsensical?
3. **Synthesis**: The AI automatically generates a professional title and priority level based on the analysis.

---

### 6. Core Features
- **Geospatial Reporting**: Precision pinning of issues on an interactive map.
- **Municipal Assignment Tier**: Incoming reports are automatically routed to the relevant Zonal Authority (Municipality Management Module).
- **Community Feed Proximity**: Automatically sorts reports based on proximity to the user's current GPS location using the Haversine formula.
- **Real-time Status Notifications**: In-app toast alerts triggered by Appwrite Realtime subscriptions when an authority updates a user's report status.
- **Offline Resilience**: Persistent local queue (LocalStorage) for reports submitted without connectivity, with automatic background synchronization upon network restoration.
- **Heatmap Analytics**: Visualizes "Hot Zones" for urban planners to prioritize infrastructure spending.
- **Premium Dashboard**: A full-featured Command Center for municipal admins to manage workflows, export CSV reports, and approve secondary admins.

### 7. User Stories & Functional Requirements

The following user stories were implemented to meet the project's core objectives:

| ID | User Role | Story Description | Status |
| :--- | :--- | :--- | :--- |
| **US-1** | **Citizen** | As a citizen, I want to report a civic issue with a photo and location so that authorities can fix it. | **Implemented** |
| **US-2** | **Citizen** | As a citizen, I want to see my report's status (Reported, Verified, In Progress, Resolved) so that I know it's being handled. | **Implemented** |
| **US-3** | **Citizen** | As a citizen, I want to upvote issues reported by others to highlight community priorities. | **Implemented** |
| **US-4** | **Authority** | As a municipal admin, I want to verify incoming reports using AI to filter out fraudulent or low-quality data. | **Implemented** |
| **US-5** | **Authority** | As a municipal admin, I want to assign issues to specific municipalities/departments for structured resolution. | **Implemented** |
| **US-6** | **Authority** | As a municipal admin, I want to export CSV reports of active issues for offline administrative auditing. | **Implemented** |
| **US-7** | **Super Admin**| As a super admin, I want to approve or reject new admin registrations to maintain system security. | **Implemented** |
| **US-8** | **All Users** | As a user, I want to log in using Google OAuth for a secure and seamless authentication experience. | **Implemented** |

---

### 8. Implementation Details
#### 8.1 "Premium Glassmorphic" UI
The UI balances technical density with accessibility. Key elements include:
- **Optimistic UI Updates**: Instant feedback on upvotes and status changes using React state before DB confirmation.
- **Motion Transitions**: Fluid step-by-step reporting flow using Framer Motion.
- **Real-time Subscriptions**: Appwrite WebSockets ensure the Admin Dashboard updates live as reports come in.

#### 8.2 Image Optimization
Utilizes `browser-image-compression` to ensure that reports submitted in low-bandwidth areas (mobile data) are transmitted efficiently without losing critical visual evidence.

---

### 9. Security & Trust
- **HHard Thresholding**: Reports with an AI Similarity Score < 50% are automatically flagged as invalid.
- **Role-Based Access Control (RBAC)**: Only approved municipal accounts can update issue statuses or assign personnel.
- **Encryption**: All user-submitted images are stored in encrypted Appwrite buckets.

---

### 10. Conclusion & Roadmap
CivicGram proves that AI and modern cloud-native architectures can solve legacy governance challenges. 

**Future Roadmap**:
1. **Blockchain Integration**: Permanent, immutable ledger for civic resolutions.
2. **Mobile App**: Native Android/iOS applications for field authorities.
3. **Predictive Analytics**: Using historical data to predict infrastructure failure before it occurs.

---
*Created by Shan Neeraj, Rahul Nambiyar, Rithish for CivicGram Project.*
