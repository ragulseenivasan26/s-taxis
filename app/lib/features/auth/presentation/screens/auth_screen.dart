import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';
import 'phone_capture_screen.dart';

/// Two sign-in paths, per the agreed approach:
/// 1. Google Sign-In (primary) — one tap, Firebase handles everything.
/// 2. Email OTP (fallback) — for anyone without a Google account: we email
///    a 6-digit code via the backend's /auth/email-otp endpoints, then sign
///    in with the returned Firebase custom token.
///
/// Neither path collects a phone number directly — that's asked once,
/// right after sign-in, in PhoneCaptureScreen (it's for the driver to
/// contact the passenger, not for login).
///
/// SETUP NEEDED (can't be done from this sandbox — do these once):
/// - Firebase console → Authentication → Sign-in method → enable "Google".
/// - Firebase console → Project settings → Your apps → add the Android
///   app's SHA-1 (and SHA-256) fingerprint (`./gradlew signingReport`),
///   then re-download google-services.json if prompted.
class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key, required this.role});

  final String role; // "passenger" | "driver"

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _emailController = TextEditingController();
  final _codeController = TextEditingController();
  bool _isBusy = false;
  bool _codeSent = false;
  String? _error;

  Future<void> _signInWithGoogle() async {
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      final googleUser = await GoogleSignIn().signIn();
      if (googleUser == null) return; // user cancelled the picker
      final googleAuth = await googleUser.authentication;
      final credential = GoogleAuthProvider.credential(
        accessToken: googleAuth.accessToken,
        idToken: googleAuth.idToken,
      );
      await FirebaseAuth.instance.signInWithCredential(credential);
      await _afterSignIn();
    } catch (e) {
      setState(() => _error = 'Google sign-in failed: $e');
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  Future<void> _sendEmailOtp() async {
    final email = _emailController.text.trim();
    if (email.isEmpty) return;
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      final response = await ApiClient.instance.post('/auth/email-otp/request', {'email': email});
      if (response.statusCode == 200) {
        setState(() => _codeSent = true);
      } else {
        setState(() => _error = 'Could not send code: ${response.body}');
      }
    } catch (e) {
      setState(() => _error = 'Could not reach the backend: $e');
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  Future<void> _verifyEmailOtp() async {
    final email = _emailController.text.trim();
    final code = _codeController.text.trim();
    if (code.isEmpty) return;
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      final response = await ApiClient.instance
          .post('/auth/email-otp/verify', {'email': email, 'code': code});
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final token = data['firebase_custom_token'] as String?;
        if (token == null) {
          setState(() => _error = 'Unexpected response from server.');
          return;
        }
        await FirebaseAuth.instance.signInWithCustomToken(token);
        await _afterSignIn();
      } else {
        setState(() => _error = 'Incorrect or expired code.');
      }
    } catch (e) {
      setState(() => _error = 'Could not reach the backend: $e');
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  Future<void> _afterSignIn() async {
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => PhoneCaptureScreen(role: widget.role)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Sign in — ${widget.role}')),
      body: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              height: 52,
              child: OutlinedButton.icon(
                onPressed: _isBusy ? null : _signInWithGoogle,
                icon: const Icon(Icons.g_mobiledata, size: 28),
                label: const Text('Continue with Google'),
              ),
            ),
            const SizedBox(height: 24),
            const Row(
              children: [
                Expanded(child: Divider()),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: 8),
                  child: Text('or'),
                ),
                Expanded(child: Divider()),
              ],
            ),
            const SizedBox(height: 24),
            TextField(
              controller: _emailController,
              keyboardType: TextInputType.emailAddress,
              enabled: !_codeSent,
              decoration: const InputDecoration(hintText: 'you@gmail.com'),
            ),
            const SizedBox(height: 12),
            if (_codeSent)
              TextField(
                controller: _codeController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(hintText: 'Enter the 6-digit code'),
              ),
            const SizedBox(height: 16),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(_error!, style: const TextStyle(color: AppColors.error)),
              ),
            ElevatedButton(
              onPressed: _isBusy ? null : (_codeSent ? _verifyEmailOtp : _sendEmailOtp),
              child: _isBusy
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : Text(_codeSent ? 'Verify & continue' : 'Email me a code'),
            ),
          ],
        ),
      ),
    );
  }
}
