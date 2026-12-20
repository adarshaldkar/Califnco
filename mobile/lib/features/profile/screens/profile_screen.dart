import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../app/theme/theme_controller.dart';
import '../../addresses/data/address_repository.dart';
import '../../addresses/models/saved_address.dart';
import '../../addresses/screens/map_address_picker_screen.dart';
import '../../auth/models/user_profile.dart';
import '../../auth/state/auth_controller.dart';
import '../../dealer/screens/dealer_apply_screen.dart';
import '../../referrals/widgets/referral_card.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  final UserProfile profile;

  const ProfileScreen({super.key, required this.profile});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  late TextEditingController _nameCtrl;
  late TextEditingController _phoneCtrl;
  bool _saving = false;
  String? _statusMsg;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.profile.name);
    _phoneCtrl = TextEditingController(text: widget.profile.phone);
  }

  @override
  void didUpdateWidget(covariant ProfileScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.profile.name != widget.profile.name &&
        _nameCtrl.text == oldWidget.profile.name) {
      _nameCtrl.text = widget.profile.name;
    }
    if (oldWidget.profile.phone != widget.profile.phone &&
        _phoneCtrl.text == oldWidget.profile.phone) {
      _phoneCtrl.text = widget.profile.phone;
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _saveProfile() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _statusMsg = null;
    });

    try {
      await ref.read(apiClientProvider).patch('/api/profile', {
        'name': _nameCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
      });
      setState(() => _statusMsg = 'Profile updated successfully.');
    } catch (e) {
      setState(() => _statusMsg = 'Update failed: $e');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _addOrEditAddress([SavedAddress? existing]) async {
    final picked = await Navigator.of(context).push<SavedAddress>(
      MaterialPageRoute(
        builder: (_) => MapAddressPickerScreen(
          defaultRecipient: widget.profile.name,
          defaultPhone: widget.profile.phone.isNotEmpty
              ? widget.profile.phone
              : '+919876543210',
          initialAddress: existing,
        ),
      ),
    );
    if (picked != null && mounted) {
      await ref
          .read(addressRepositoryProvider)
          .saveAddress(widget.profile.uid, picked);
    }
  }

  @override
  Widget build(BuildContext context) {
    final addressesAsync = ref.watch(savedAddressesProvider(widget.profile.uid));
    final themeMode = ref.watch(themeModeProvider);
    final isDark = themeMode == ThemeMode.dark ||
        (themeMode == ThemeMode.system &&
            Theme.of(context).brightness == Brightness.dark);

    return Scaffold(
      appBar: AppBar(title: const Text('My Profile')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        CircleAvatar(
                          radius: 24,
                          child: Text(
                            widget.profile.name.isNotEmpty
                                ? widget.profile.name[0].toUpperCase()
                                : 'A',
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                widget.profile.email,
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                              const SizedBox(height: 2),
                              Chip(
                                label: Text(
                                  widget.profile.isApprovedDealer
                                      ? 'Approved B2B Dealer'
                                      : 'Customer Account',
                                ),
                                visualDensity: VisualDensity.compact,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _nameCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Full Name',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) =>
                          (v == null || v.trim().length < 2) ? 'Min 2 chars' : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: const InputDecoration(
                        labelText: 'Phone Number',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) =>
                          (v == null || !SavedAddress.isValidPhone(v))
                              ? 'Valid 10-15 digit phone'
                              : null,
                    ),
                    if (_statusMsg != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        _statusMsg!,
                        style: TextStyle(
                          color: _statusMsg!.startsWith('Update failed')
                              ? Colors.red
                              : Colors.teal,
                          fontSize: 12,
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),
                    FilledButton(
                      onPressed: _saving ? null : _saveProfile,
                      child: _saving
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text('Save Profile Changes'),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Saved Delivery Addresses',
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              TextButton.icon(
                onPressed: () => _addOrEditAddress(),
                icon: const Icon(Icons.add_location_alt_outlined),
                label: const Text('Add on Map'),
              ),
            ],
          ),
          addressesAsync.when(
            loading: () => const LinearProgressIndicator(),
            error: (e, _) => Text('Address load error: $e'),
            data: (addresses) {
              if (addresses.isEmpty) {
                return const Card(
                  child: Padding(
                    padding: EdgeInsets.all(16),
                    child: Text('No saved addresses yet. Add one using OpenStreetMap.'),
                  ),
                );
              }
              return Column(
                children: addresses
                    .map(
                      (a) => Card(
                        child: ListTile(
                          leading: const Icon(Icons.location_on_outlined, color: Colors.teal),
                          title: Text('${a.label} • ${a.recipient}'),
                          subtitle: Text(
                            '${a.line1}, ${a.city} - ${a.pin}',
                          ),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                tooltip: 'Edit',
                                icon: const Icon(Icons.edit_outlined),
                                onPressed: () => _addOrEditAddress(a),
                              ),
                              IconButton(
                                tooltip: 'Delete',
                                icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
                                onPressed: () => ref
                                    .read(addressRepositoryProvider)
                                    .deleteAddress(widget.profile.uid, a.id),
                              ),
                            ],
                          ),
                        ),
                      ),
                    )
                    .toList(),
              );
            },
          ),
          const SizedBox(height: 16),
          ReferralCard(profile: widget.profile),
          const SizedBox(height: 16),
          Card(
            child: Column(
              children: [
                SwitchListTile(
                  title: const Text('Dark Mode'),
                  subtitle: const Text('Persist dark theme across sessions'),
                  value: isDark,
                  onChanged: (val) =>
                      ref.read(themeModeProvider.notifier).toggleDarkMode(val),
                ),
                if (widget.profile.isActiveCustomer) ...[
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.storefront_outlined, color: Colors.teal),
                    title: const Text('Apply as B2B Dealer'),
                    subtitle: const Text('Request wholesale pricing & bulk order access'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () {
                      Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => DealerApplyScreen(
                            defaultPhone: widget.profile.phone,
                          ),
                        ),
                      );
                    },
                  ),
                ],
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.logout, color: Colors.redAccent),
                  title: const Text('Sign Out'),
                  onTap: () => ref.read(authRepositoryProvider).signOut(),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
