import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../driver/presentation/screens/driver_home_screen.dart';
import '../../../passenger/presentation/screens/passenger_home_screen.dart';

/// Shown right after Google/email sign-in. Neither sign-in method gives us
/// a phone number, but the driver still needs one to contact the
/// passenger — so we ask for it once here and save it on the profile.
///
/// If the backend already has a profile for this user (returning user),
/// this screen is skipped entirely — see the check in initState.
class PhoneCaptureScreen extends StatefulWidget {
  const PhoneCaptureScreen({super.key, required this.role});

  final String role;

  @override
  State<PhoneCaptureScreen> createState() => _PhoneCaptureScreenState();
}

class _PhoneCaptureScreenState extends State<PhoneCaptureScreen> {
  final _phoneController = TextEditingController();
  bool _isChecking = true;
  bool _isSaving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _checkExistingProfile();
  }

  Future<void> _checkExistingProfile() async {
    try {
      final response = await ApiClient.instance.get('/users/me');
      if (response.statusCode == 200 && mounted) {
        _goToHome();
        return;
      }
    } catch (_) {
      // Fall through to asking for the phone number.
    }
    if (mounted) setState(() => _isChecking = false);
  }

  Future<void> _saveProfile() async {
    final phone = _phoneController.text.trim();
    if (phone.isEmpty) return;
    setState(() {
      _isSaving = true;
      _error = null;
    });
    try {
      final user = FirebaseAuth.instance.currentUser;
      final response = await ApiClient.instance.post('/users/me', {
        'full_name': user?.displayName ?? user?.email?.split('@').first ?? 'S-TAXI user',
        'phone_number': phone,
        'role': widget.role,
      });
      if (response.statusCode == 200) {
        // The backend just set a "role" custom claim on this Firebase
        // account, but the ID token already cached on this device doesn't
        // have it yet — force a fresh one now, or every /bookings call
        // will 403 with "requires the passenger role" until the cached
        // token happens to expire on its own.
        await FirebaseAuth.instance.currentUser?.getIdToken(true);
        _goToHome();
      } else {
        setState(() => _error = 'Could not save profile: ${response.body}');
      }
    } catch (e) {
      setState(() => _error = 'Could not reach the backend: $e');
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  void _goToHome() {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) =>
            widget.role == 'driver' ? const DriverHomeScreen() : const PassengerHomeScreen(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isChecking) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return Scaffold(
      appBar: AppBar(title: const Text('One more thing')),
      body: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              "What's your phone number?",
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 4),
            const Text(
              "So your driver can reach you about the trip.",
              style: TextStyle(color: Colors.grey),
            ),
            const SizedBox(height: 20),
            TextField(
              controller: _phoneController,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(
                prefixText: '+91 ',
                hintText: '10-digit mobile number',
              ),
            ),
            const SizedBox(height: 16),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(_error!, style: const TextStyle(color: AppColors.error)),
              ),
            ElevatedButton(
              onPressed: _isSaving ? null : _saveProfile,
              child: _isSaving
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Continue'),
            ),
          ],
        ),
      ),
    );
  }
}