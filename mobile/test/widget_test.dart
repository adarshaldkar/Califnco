import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:aquapure_commerce/features/auth/screens/auth_screen.dart';

void main() {
  testWidgets('AuthScreen renders login and registration toggle', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: MaterialApp(home: AuthScreen()),
      ),
    );
    expect(find.text('AquaPure Commerce'), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
    await tester.tap(find.text('Register'));
    await tester.pump();
    expect(find.text('Dealer (B2B)'), findsOneWidget);
  });
}
