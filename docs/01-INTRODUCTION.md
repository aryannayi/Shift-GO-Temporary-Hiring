# 1. Introduction

## 1.1 Background

Local retail stores, cafes, restaurants, and warehouses frequently face sudden staffing shortages caused by peak-hour rushes, seasonal demand, or last-minute worker absences. Traditional hiring processes—posting on generic job boards, screening resumes, and coordinating via phone calls or messaging apps—are too slow for same-day or next-day hourly shifts. At the same time, part-time and gig workers looking for short-term work in their neighbourhood struggle with fragmented communication, unclear hourly terms, and unverified attendance or payout tracking.

## 1.2 Purpose of the Project

**ShiftGo** is an AI-assisted temporary workforce management platform that connects verified local businesses with available workers for short-term, hourly shifts. The platform streamlines the entire shift lifecycle—from AI-assisted shift drafting and skill-based matching to time-limited job offers, atomic shift booking, 6-digit OTP attendance verification, and simulated INR earnings tracking—within a unified web application.

## 1.3 Overview of the System

ShiftGo is built as a full-stack Next.js web application with role-based workspaces for three types of registered users: **workers**, **businesses**, and **administrators** (see section 8). Unauthenticated visitors can land on the home page, browse open shifts via the public shifts API, or register for a worker or business account.

- **Workers (`/worker`)** browse open and rescue-active shifts, view skill and area match scores, apply to shifts, receive time-limited offers, accept offers atomically into confirmed bookings, verify arrival with a 6-digit check-in OTP, approve proposed extra hours, check out, and track simulated INR earnings.
- **Businesses (`/business`)** register their establishment (pending admin verification), draft shift descriptions using Google Gemini AI (with deterministic fallback), publish shifts, review ranked applicants, send time-limited offers, propose extra hours, and monitor active bookings and rescue status.
- **Administrators (`/admin`)** verify or reject pending business profiles, monitor active and rescue-active shifts across the platform, and inspect the immutable `AuditLog` trail.
- **AI-assisted features** use Google Gemini (`gemini-2.5-flash`) with deterministic fallbacks to draft shift descriptions and explain worker-to-shift fit while keeping human approval in the loop.

## 1.4 Intended Audience

This documentation is intended for project evaluators and guides assessing the ShiftGo capstone project, as well as developers who will maintain, test, or extend the platform in the future.

## 1.5 Organisation of This Document

| Section | Title | What it covers |
|---|---|---|
| 1 | Introduction | Background, purpose, system overview, and document structure |
| 2 | Project Definition | Problem statement, objectives, scope, assumptions, and deliverables |
| 3 | Project Profile | Key project metadata and technology summary |
| 4 | Tools and Technology | Technology stack with justification, tools, and deployment environment |
| 5 | Feasibility Study | Technical, economic, operational, schedule, and legal feasibility |
| 6 | Modules of the System | Functional modules, API conventions, endpoints, and AI integration |
| 7 | Features of the System | Role-specific features, platform features, security controls, and known gaps |
| 8 | Users of the System | User roles, technical expectations, and permissions matrix |
| 9 | Architecture Diagram | System architecture and major design decision records |
| 10 | UML Diagrams | Class, use case, sequence, and activity diagrams |
| 11 | Database Design | Database choice, ER diagram, data dictionary, and indexes |
| 12 | GUI Design | Screen walkthroughs, UI states, and API mappings |
| 13 | MIS Reports Design | Management report catalogue, parameters, and sample layouts |
| 14 | Conclusion and Future Scope | Summary, objective traceability, QA/testing, limitations, and future work |
