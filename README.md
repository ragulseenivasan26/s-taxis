# S-TAXI 🚕
### Taxi Booking Application – S-TAXI, Kovilpatti

S-TAXI is an Android taxi-booking application developed for S-TAXI, Kovilpatti. It allows passengers to register, select pickup and drop locations, view estimated fares, and book Sedan or SUV rides. The application supports Passenger and Driver roles.

## Project Overview

| Component | Technology |
|---|---|
| Mobile Application | Flutter (Android) |
| Backend | Python – FastAPI |
| Database | Supabase (PostgreSQL) |
| Authentication | Firebase Authentication |
| Location Services | Geocoding and Reverse Geocoding |

## Project Structure

```text
s-taxi/
├── backend/       # FastAPI backend
├── web/           # React + Vite web platform (Passenger, Driver Console, History & Payment Verification)
├── app/           # Flutter Android application
├── PAYMENT_NOTES.md
├── README.md
└── .gitignore
```

## Web Platform – Run Locally

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5173` to use the interactive Passenger Booking flow, Driver Console, Booking History & Customer Ratings, and UPI/Cash Payment Verification Console.

## Backend – Run Locally

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env   # then fill in Supabase/Firebase/Maps keys
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Flutter App – Run Locally

```bash
cd app
flutter clean
flutter pub get
dart run flutter_launcher_icons
dart run flutter_native_splash:create
adb reverse tcp:8000 tcp:8000     #only after connecting USB to phone
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8000
```

## Current Development Status

**Core booking workflow implemented and tested.**

The following features are working:

- Firebase authentication and Google sign-in.
- Email OTP request and verification.
- Passenger profile creation and retrieval.
- Location search and selection.
- Reverse geocoding.
- Sedan and SUV fare estimation.
- Booking creation.
- Mock booking completion.
- Booking status updates in Supabase.
- Backend authentication and role-based access control.

## Database

S-TAXI uses Supabase PostgreSQL to store:

- Passenger and driver profiles.
- Driver and vehicle information.
- Booking details and statuses.
- Email OTP records.

The database schema and migrations are maintained in the backend project.

The Supabase service-role key is used by the backend for authorized database operations. It must remain server-side and must never be included in the Flutter application.

## Payment Integration

Payment processing is currently mocked for development and testing.

Actual payment gateway integration, UPI payments, payment verification, and transaction handling are still pending.

Refer to `PAYMENT_NOTES.md` for payment-related decisions and implementation notes.

## Fare Calculation

Fare estimation is implemented using a placeholder tariff.

The final fare structure must be updated after receiving the official S-TAXI Sedan and SUV rate card.

Current placeholder rates must not be treated as final customer pricing.

## Remaining Development Work

1. Finalize the official Sedan and SUV fare rates.
2. Complete and test the driver-side workflow.
3. Implement vehicle registration and driver management.
4. Implement automatic driver assignment and notifications.
5. Integrate a real payment gateway and UPI payments.
6. Implement booking history.
7. Implement post-trip driver ratings and reviews.
8. Complete end-to-end testing and production security checks.
9. Prepare the release build and publish the application on Google Play Store.

## Development Notes

- Platform: Android.
- Flutter application and FastAPI backend are maintained in the same repository.
- Firebase handles user authentication.
- Supabase handles application data.
- Payment processing is not yet production-ready.
- Fare rates are provisional until the official rate card is received.

---

**S-TAXI – Making taxi booking simpler.**