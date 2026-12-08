import 'package:flutter/material.dart';

/// PRD section 2 (Driver): availability toggle, incoming booking requests,
/// vehicle management. Placeholder until booking/assignment flow is built.
class DriverHomeScreen extends StatelessWidget {
  const DriverHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('S-TAXI — Driver')),
      body: const Center(
        child: Padding(
          padding: EdgeInsets.all(24.0),
          child: Text(
            'Availability toggle + incoming bookings list go here.\n\n'
            'Next up: register a vehicle via POST /vehicles/,\n'
            'then wire booking-request push notifications (FCM).',
            textAlign: TextAlign.center,
          ),
        ),
      ),
    );
  }
}
