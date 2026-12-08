# CIVICNEXUS
### An AI-Driven Multi-Stakeholder Framework for Intelligent Village Problem Prioritization, Resolver Matching, and Predictive Panchayat Governance

**Connect • Govern • Empower**

CivicNexus is a digital village governance platform designed to connect citizens, Panchayat officials, and NGOs through a common system. It promotes transparent governance, citizen participation, efficient grievance management, and collaborative village development.

---

## 1. Problem Statement

Rural communities face several governance challenges:

- Lack of proper facilities for reporting and tracking local issues.
- Delays in resolving problems related to water, sanitation, roads, electricity, and public facilities.
- Limited communication between citizens and Panchayat authorities.
- Lack of transparency in grievance resolution.
- Limited collaboration between Panchayats, NGOs, and citizens.
- Difficulty identifying and prioritizing urgent community needs.

CivicNexus addresses these challenges through a unified digital governance platform.

## 2. Objectives

- Encourage citizens to actively participate in village development.
- Improve grievance reporting and resolution transparency.
- Support intelligent issue prioritization.
- Connect Panchayat officials with suitable resolvers and NGOs.
- Promote community-driven initiatives.
- Provide useful governance insights through analytics.
- Encourage accountability and collaborative decision-making.

## 3. Key Features

### Citizen Module
- Citizen registration and login.
- Personalized citizen dashboard.
- Report grievances with descriptions, categories, and supporting images.
- Track grievance status and updates.
- View and propose village development initiatives.
- Participate in community initiatives.
- Access government schemes and notices.
- Earn and view participation rewards.

### Panchayat Official Module
- Panchayat dashboard.
- View and manage citizen grievances.
- Review and update grievance status.
- Assign grievances to appropriate departments or resolvers.
- Review citizen-proposed initiatives.
- Monitor village development activities.
- View governance statistics and reports.

### NGO Module
- NGO registration and login.
- NGO dashboard.
- Discover community needs and proposed initiatives.
- Offer support for village development activities.
- Collaborate with Panchayat officials and citizens.
- Track submitted support offers and contributions.

### Admin Module
- Manage platform users and roles.
- Review account verification requests.
- Monitor platform activities.
- Manage user access and governance records.

### Intelligent Governance Features
- Rule-based grievance priority assessment.
- Issue categorization and prioritization support.
- Resolver matching support.
- Governance analytics and reporting.
- Predictive governance capabilities as a future enhancement.

*Note: Priority recommendations are advisory. Final decisions remain with authorized Panchayat officials. AI/ML-based prediction should be distinguished from currently implemented rule-based functionality.*

## 4. Stakeholders

| Stakeholder | Responsibility |
|---|---|
| Citizens | Report issues and participate in development |
| Panchayat Officials | Review grievances and coordinate resolutions |
| NGOs | Support community initiatives and development |
| Administrators | Manage users and platform access |

## 5. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Authentication | JWT, bcrypt |
| Database / Storage | Local JSON storage; MongoDB integration where configured |
| Development Environment | Visual Studio Code |
| Version Control | Git and GitHub |

## 6. System Architecture

The application follows a client-server architecture:

1. **Frontend:** Provides role-based interfaces for citizens, Panchayat officials, NGOs, and administrators.
2. **Backend:** Handles API requests, authentication, authorization, and application logic.
3. **Data Layer:** Stores user information, grievances, initiatives, rewards, and other governance records.
4. **Intelligent Processing:** Supports issue prioritization and resolver recommendations.
5. **Analytics:** Presents governance information to support decision-making.

## 7. Project Structure

```text
CIVICNEXUS/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── services/
│   │   └── server.js
│   ├── scripts/
│   └── package.json
│
├── public/
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── context/
│   ├── assets/
│   └── App.tsx
│
├── .gitignore
├── package.json
└── README.md
```

*The structure above is illustrative. Actual folders may vary with the current implementation.*

## 8. Installation and Setup

### Prerequisites

Install the following:

- Node.js
- npm
- Git
- Visual Studio Code

### Step 1: Clone the Repository

```bash
git clone https://github.com/Shruthi-2811/CivicNexus.git
```

### Step 2: Navigate to the Project

```bash
cd CivicNexus
```

### Step 3: Install Frontend Dependencies

```bash
npm install
```

### Step 4: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 5: Configure Environment Variables

Create a `.env` file inside the backend folder if required by the current backend configuration.

Example:

```env
PORT=5000
JWT_SECRET=your_secure_secret
```

Add any database configuration required by your selected storage setup.

Do not upload real credentials or secrets to GitHub.

### Step 6: Start the Backend

From the backend folder:

```bash
npm run dev
```

### Step 7: Start the Frontend

Open a second terminal in the main project folder:

```bash
npm run dev
```

Open the local URL displayed by Vite, usually:

```text
http://localhost:5173
```

The backend normally runs on:

```text
http://localhost:5000
```

## 9. Expected Impact

- Improved citizen participation.
- More transparent grievance management.
- Better coordination among stakeholders.
- Increased NGO involvement in rural development.
- Improved identification of priority community needs.
- Data-supported Panchayat decision-making.

## 10. Future Enhancements

- Multilingual support with additional regional languages.
- AI/ML-based grievance classification and prediction.
- GIS-based village issue mapping.
- SMS and WhatsApp notifications.
- Integration with government schemes and services.
- Advanced analytics and development forecasting.
- Mobile application for easier rural accessibility.

## 11. Project Information

**Project Name:** CivicNexus  
**Domain:** Rural Governance and Digital Public Services  
**Focus:** Smart Village Development and Participatory Governance  
**Repository:** https://github.com/Shruthi-2811/CivicNexus

---

**CivicNexus – Connecting Citizens, Strengthening Governance, Empowering Villages.**
