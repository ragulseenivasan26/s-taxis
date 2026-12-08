import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';
import 'cancel_reason_screen.dart';
import 'trip_end_card_screen.dart';

/// Wireframe's "Finding a driver near you" loading screen.
///
/// *** MOCK ***: there's no real driver-matching backend yet (that's still
/// a pending task — see PAYMENT_NOTES.md / project notes). After a short
/// simulated wait this calls the backend's dev-only
/// POST /bookings/{id}/mock-complete, which assigns a fake driver and marks
/// the trip paid, so the rest of the UI (end card) can be built and tested
/// now. Swap this screen's body for real status polling once driver
/// assignment exists — the end card doesn't need to change.
class FindingDriverScreen extends StatefulWidget {
  const FindingDriverScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  State<FindingDriverScreen> createState() => _FindingDriverScreenState();
}

class _FindingDriverScreenState extends State<FindingDriverScreen> {
  Timer? _mockTimer;
  String? _error;

  @override
  void initState() {
    super.initState();
    _mockTimer = Timer(const Duration(seconds: 4), _completeMock);
  }

  @override
  void dispose() {
    _mockTimer?.cancel();
    super.dispose();
  }

  Future<void> _completeMock() async {
    try {
      final response =
          await ApiClient.instance.post('/bookings/${widget.bookingId}/mock-complete', {});
      if (response.statusCode != 200) {
        setState(() => _error = 'Could not complete the trip: ${response.body}');
        return;
      }
      final booking = jsonDecode(response.body) as Map<String, dynamic>;
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => TripEndCardScreen(booking: booking)),
      );
    } catch (e) {
      if (mounted) setState(() => _error = 'Could not reach the backend: $e');
    }
  }

  Future<void> _cancel() async {
    _mockTimer?.cancel();
    final cancelled = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => CancelReasonScreen(bookingId: widget.bookingId)),
    );
    if (cancelled == true && mounted) {
      Navigator.of(context).popUntil((route) => route.isFirst);
    } else {
      // User backed out of cancelling — resume the mock wait.
      _mockTimer = Timer(const Duration(seconds: 2), _completeMock);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.all(24),
                decoration: const BoxDecoration(
                  color: AppColors.checkeredYellow,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.local_taxi, size: 48, color: AppColors.black),
              ),
              const SizedBox(height: 24),
              const Text(
                'Finding a driver near you',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 6),
              const Text(
                'This usually takes less than a minute.',
                style: TextStyle(color: Colors.grey),
              ),
              const SizedBox(height: 32),
              if (_error != null)
                Text(_error!, style: const TextStyle(color: AppColors.error), textAlign: TextAlign.center)
              else
                const CircularProgressIndicator(),
              const SizedBox(height: 48),
              TextButton(
                onPressed: _cancel,
                child: const Text('Cancel trip', style: TextStyle(color: AppColors.error)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
