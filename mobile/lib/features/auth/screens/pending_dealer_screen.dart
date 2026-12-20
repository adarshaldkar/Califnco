import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../dealer/screens/dealer_apply_screen.dart';
import '../models/user_profile.dart';
import '../state/auth_controller.dart';

class PendingDealerScreen extends ConsumerWidget {
  final UserProfile profile;

  const PendingDealerScreen({super.key, required this.profile});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isRejected = profile.isRejectedDealer;
    final appStream = FirebaseFirestore.instance
        .collection('dealerApplications')
        .doc(profile.uid)
        .snapshots();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Dealer Verification'),
        actions: [
          IconButton(
            onPressed: () => ref.read(authRepositoryProvider).signOut(),
            icon: const Icon(Icons.logout),
            tooltip: 'Sign Out',
          ),
        ],
      ),
      body: StreamBuilder<DocumentSnapshot<Map<String, dynamic>>>(
        stream: appStream,
        builder: (context, snapshot) {
          final appData = snapshot.data?.data();
          final reason = appData?['decisionReason']?.toString();

          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 400),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      isRejected
                          ? Icons.cancel_outlined
                          : Icons.hourglass_top_rounded,
                      size: 64,
                      color: isRejected ? Colors.red : Colors.amber.shade700,
                    ),
                    const SizedBox(height: 16),
                    Text(
                      isRejected
                          ? 'Dealer Application Rejected'
                          : 'Pending Admin Approval',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      isRejected
                          ? (reason ??
                              'Your dealer application for ${profile.businessName ?? "your business"} was not approved.')
                          : 'Your dealer account (${profile.businessName ?? profile.email}) is waiting for administrator approval. Wholesale pricing unlocks automatically once approved.',
                      textAlign: TextAlign.center,
                    ),
                    if (isRejected) ...[
                      const SizedBox(height: 20),
                      FilledButton.icon(
                        onPressed: () {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => DealerApplyScreen(
                                defaultPhone: profile.phone,
                                initialBusinessName: profile.businessName,
                              ),
                            ),
                          );
                        },
                        icon: const Icon(Icons.refresh),
                        label: const Text('Update & Resubmit Application'),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
