# Akshara Leave Management System

## Overview
A comprehensive role-based Leave Management System for Akshara Enterprises.
This application facilitates leave tracking, application, and approval processes for employees and HR administrators.

## Features
- **Role-Based Access Control**: Secure dashboards for HR and Employees.
- **Leave Application**: Employees can apply for General and Flexi leaves.
- **Approval Workflow**: HR can approve or reject leave requests.
- **Leave Operations**:
  - **General Leaves**: Standard leave tracking.
  - **Flexi Leaves**: Advanced logic (7-day advance notice, max 2 per year).
- **Analytics**: HR Dashboard with leave summaries and employee leave history.
- **Google Authentication**: Secure login via Google OAuth.

## Tech Stack
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Shadcn UI
- **Backend/Database**: Supabase (PostgreSQL, Auth, Edge Functions)

## Getting Started

### Prerequisites
- Node.js (Latest LTS)
- npm or yarn

### Installation
1. Clone the repository:
   ```bash
   git clone <repository-url>
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   Create a `.env` file in the root directory with:
   ```env
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```

## Project Structure
- `/src/components`: Reusable UI components
- `/src/pages`: Page views (HR, Employee, Auth)
- `/src/contexts`: React Contexts (Auth, etc.)
- `/src/integrations`: Supabase client and types
- `/supabase`: Database migrations and functions

## Deployment
Build the project for production:
```bash
npm run build
```
