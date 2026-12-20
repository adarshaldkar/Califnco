import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../features/auth/screens/auth_screen.dart';
import '../features/auth/screens/pending_dealer_screen.dart';
import '../features/auth/state/auth_controller.dart';
import 'app_shell.dart';
import 'theme/app_theme.dart';
import 'theme/theme_controller.dart';

class AquaPureApp extends ConsumerWidget {
  const AquaPureApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final themeMode = ref.watch(themeModeProvider);

    return MaterialApp(
      title: 'AquaPure Commerce',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: themeMode,
      home: const _AuthGate(),
    );
  }
}

class _AuthGate extends ConsumerWidget {
  const _AuthGate();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final userAsync = ref.watch(firebaseUserProvider);

    return userAsync.when(
      loading: () => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      ),
      error: (err, _) => Scaffold(
        body: Center(child: Text('Auth initialization error: $err')),
      ),
      data: (user) {
        if (user == null) {
          return const AuthScreen();
        }
        final profileAsync = ref.watch(currentUserProfileProvider);
        return profileAsync.when(
          loading: () => const Scaffold(
            body: Center(child: CircularProgressIndicator()),
          ),
          error: (err, _) => Scaffold(
            body: Center(child: Text('Profile load error: $err')),
          ),
          data: (profile) {
            if (profile == null) {
              return const Scaffold(
                body: Center(child: Text('Initializing user profile...')),
              );
            }
            if (profile.isPendingDealer || profile.isRejectedDealer) {
              return PendingDealerScreen(profile: profile);
            }
            return AppShell(profile: profile);
          },
        );
      },
    );
  }
}
