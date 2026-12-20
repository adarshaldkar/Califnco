import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_client.dart';
import '../../auth/models/user_profile.dart';
import '../../auth/state/auth_controller.dart';

class ReferralCard extends ConsumerStatefulWidget {
  final UserProfile profile;

  const ReferralCard({super.key, required this.profile});

  @override
  ConsumerState<ReferralCard> createState() => _ReferralCardState();
}

class _ReferralCardState extends ConsumerState<ReferralCard> {
  final _codeCtrl = TextEditingController();
  bool _loadingCode = false;
  bool _claiming = false;
  String? _referralCode;
  String? _referredByCode;
  int _referralCount = 0;
  String? _feedback;
  bool _feedbackError = false;

  @override
  void initState() {
    super.initState();
    _syncFromProfile();
    if (_referralCode == null) {
      Future.microtask(_ensureReferralCode);
    }
  }

  @override
  void didUpdateWidget(covariant ReferralCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.profile != widget.profile) {
      _syncFromProfile();
    }
  }

  void _syncFromProfile() {
    _referralCode ??= widget.profile.referralCode;
    _referredByCode ??= widget.profile.referredByCode;
    _referralCount = widget.profile.referralCount;
  }

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _ensureReferralCode() async {
    if (_loadingCode) return;
    setState(() => _loadingCode = true);
    try {
      final res = await ref.read(apiClientProvider).post('/api/referrals/code', {});
      if (!mounted) return;
      setState(() {
        _referralCode = res['referralCode']?.toString() ?? _referralCode;
        _referredByCode = res['referredByCode']?.toString() ?? _referredByCode;
        final count = res['referralCount'];
        if (count is int) _referralCount = count;
      });
    } catch (_) {
      // Keep UI usable even if offline; user can tap Generate/Refresh.
    } finally {
      if (mounted) setState(() => _loadingCode = false);
    }
  }

  Future<void> _claimCode() async {
    final code = _codeCtrl.text.trim().toUpperCase();
    if (code.isEmpty) return;
    setState(() {
      _claiming = true;
      _feedback = null;
      _feedbackError = false;
    });
    try {
      final res = await ref.read(apiClientProvider).post('/api/referrals/claim', {
        'code': code,
      });
      if (!mounted) return;
      setState(() {
        _referredByCode = res['claimedCode']?.toString() ?? code;
        _feedback = 'Referral code $_referredByCode attributed to your account.';
        _feedbackError = false;
      });
      _codeCtrl.clear();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _feedback = e.message;
        _feedbackError = true;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _feedback = 'Failed to apply code: $e';
        _feedbackError = true;
      });
    } finally {
      if (mounted) setState(() => _claiming = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final code = _referralCode;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.card_giftcard_outlined, color: Colors.teal),
                const SizedBox(width: 8),
                Text(
                  'Referral Program',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.bold),
                ),
                const Spacer(),
                Chip(
                  label: Text('$_referralCount joined'),
                  visualDensity: VisualDensity.compact,
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (_loadingCode && code == null)
              const LinearProgressIndicator()
            else if (code != null)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Your Referral Code',
                            style: Theme.of(context).textTheme.labelSmall,
                          ),
                          SelectableText(
                            code,
                            style: Theme.of(context)
                                .textTheme
                                .titleMedium
                                ?.copyWith(fontWeight: FontWeight.bold),
                          ),
                        ],
                      ),
                    ),
                    TextButton.icon(
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: code));
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Copied referral code $code')),
                        );
                      },
                      icon: const Icon(Icons.copy_rounded, size: 18),
                      label: const Text('Copy'),
                    ),
                  ],
                ),
              )
            else
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: _ensureReferralCode,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Load Referral Code'),
                ),
              ),
            const SizedBox(height: 12),
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 220),
              child: _referredByCode != null
                  ? Row(
                      key: const ValueKey('claimed'),
                      children: [
                        const Icon(Icons.verified_outlined, color: Colors.green, size: 18),
                        const SizedBox(width: 6),
                        Text('Referred via: $_referredByCode'),
                      ],
                    )
                  : Row(
                      key: const ValueKey('claim-form'),
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _codeCtrl,
                            textCapitalization: TextCapitalization.characters,
                            decoration: const InputDecoration(
                              labelText: 'Friend Referral Code',
                              hintText: 'AQUA-XXXXXX',
                              isDense: true,
                              border: OutlineInputBorder(),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        FilledButton(
                          onPressed: _claiming ? null : _claimCode,
                          child: Text(_claiming ? '...' : 'Apply'),
                        ),
                      ],
                    ),
            ),
            if (_feedback != null) ...[
              const SizedBox(height: 8),
              Text(
                _feedback!,
                style: TextStyle(
                  fontSize: 12,
                  color: _feedbackError ? Colors.redAccent : Colors.teal,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
