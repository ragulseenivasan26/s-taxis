import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'core/theme/app_theme.dart';
import 'features/auth/presentation/screens/role_select_screen.dart';
import 'features/passenger/presentation/screens/passenger_home_screen.dart';
import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Requires `flutterfire configure` to generate firebase_options.dart
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  runApp(const STaxiApp());
}

class STaxiApp extends StatelessWidget {
  const STaxiApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'S-TAXI',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      home: const AuthGate(),
    );
  }
}

/// Routes to role-select/login when signed out, or to the right home
/// screen when already signed in. Role is read from the Firebase custom
/// claim / Supabase profile once that's wired up — for now it defaults
/// to the passenger screen for any already-signed-in user.
class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(body: Center(child: CircularProgressIndicator()));
        }
        if (snapshot.data == null) {
          return const RoleSelectScreen();
        }
        // TODO: fetch /users/me and branch to DriverHomeScreen when
        // role == "driver" instead of always defaulting to passenger.
        return const PassengerHomeScreen();
      },
    );
  }
}
