import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../addresses/data/address_repository.dart';
import '../../addresses/models/saved_address.dart';
import '../../addresses/screens/map_address_picker_screen.dart';
import '../../auth/models/user_profile.dart';
import '../../auth/state/auth_controller.dart';

class ServiceBookingScreen extends ConsumerStatefulWidget {
  final UserProfile profile;

  const ServiceBookingScreen({super.key, required this.profile});

  @override
  ConsumerState<ServiceBookingScreen> createState() =>
      _ServiceBookingScreenState();
}

class _ServiceBookingScreenState extends ConsumerState<ServiceBookingScreen> {
  final _formKey = GlobalKey<FormState>();
  final _productCtrl = TextEditingController(
    text: 'AquaPure Pro RO+UV+UF 12L Wall-Mount Purifier',
  );
  final _issueCtrl = TextEditingController();

  String _serviceType = 'Installation';
  String _slot = '10:00 AM - 1:00 PM';
  DateTime _preferredDate = DateTime.now().add(const Duration(days: 1));
  SavedAddress? _address;
  bool _submitting = false;
  String? _feedback;

  static const _serviceTypes = [
    'Installation',
    'RO Filter Replacement',
    'Annual Maintenance',
    'Repair',
  ];

  static const _slots = [
    '10:00 AM - 1:00 PM',
    '2:00 PM - 5:00 PM',
    '5:00 PM - 7:30 PM',
  ];

  @override
  void dispose() {
    _productCtrl.dispose();
    _issueCtrl.dispose();
    super.dispose();
  }

  String _isoDate(DateTime dt) =>
      '${dt.year.toString().padLeft(4, '0')}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

  Future<void> _pickAddress() async {
    final picked = await Navigator.of(context).push<SavedAddress>(
      MaterialPageRoute(
        builder: (_) => MapAddressPickerScreen(
          defaultRecipient: widget.profile.name,
          defaultPhone: widget.profile.phone.isNotEmpty
              ? widget.profile.phone
              : '+919876543210',
          initialAddress: _address,
        ),
      ),
    );
    if (picked != null && mounted) {
      await ref
          .read(addressRepositoryProvider)
          .saveAddress(widget.profile.uid, picked);
      setState(() => _address = picked);
    }
  }

  Future<void> _submitBooking() async {
    if (!_formKey.currentState!.validate()) return;
    if (_address == null) {
      setState(() => _feedback = 'Please pick a service location on the map.');
      return;
    }

    setState(() {
      _submitting = true;
      _feedback = null;
    });

    try {
      final resp = await ref.read(apiClientProvider).post('/api/service/book', {
        'serviceType': _serviceType,
        'productName': _productCtrl.text.trim(),
        'preferredDate': _isoDate(_preferredDate),
        'preferredSlot': _slot,
        'issueNotes': _issueCtrl.text.trim(),
        'address': _address!.toCheckoutPayload(),
      });
      final booking = resp['booking'] as Map<String, dynamic>;
      _issueCtrl.clear();
      setState(
        () => _feedback = 'Service booked! Ticket ID: ${booking['bookingId']}',
      );
    } catch (e) {
      setState(() => _feedback = 'Booking error: $e');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final savedAsync = ref.watch(savedAddressesProvider(widget.profile.uid));
    final bookingsStream = FirebaseFirestore.instance
        .collection('serviceBookings')
        .where('buyerUid', isEqualTo: widget.profile.uid)
        .orderBy('createdAt', descending: true)
        .limit(20)
        .snapshots();

    return Scaffold(
      appBar: AppBar(title: const Text('Service Booking')),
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
                    Text(
                      'Schedule Technician Visit',
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: _serviceType,
                      decoration: const InputDecoration(
                        labelText: 'Service Type',
                        border: OutlineInputBorder(),
                      ),
                      items: _serviceTypes
                          .map((t) => DropdownMenuItem(value: t, child: Text(t)))
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setState(() => _serviceType = v);
                      },
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _productCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Purifier / Equipment Model',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) =>
                          (v == null || v.trim().length < 2) ? 'Required' : null,
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () async {
                              final picked = await showDatePicker(
                                context: context,
                                initialDate: _preferredDate,
                                firstDate: DateTime.now(),
                                lastDate:
                                    DateTime.now().add(const Duration(days: 60)),
                              );
                              if (picked != null) {
                                setState(() => _preferredDate = picked);
                              }
                            },
                            icon: const Icon(Icons.calendar_today, size: 16),
                            label: Text(_isoDate(_preferredDate)),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: DropdownButtonFormField<String>(
                            initialValue: _slot,
                            isExpanded: true,
                            decoration: const InputDecoration(
                              border: OutlineInputBorder(),
                              isDense: true,
                            ),
                            items: _slots
                                .map((s) =>
                                    DropdownMenuItem(value: s, child: Text(s)))
                                .toList(),
                            onChanged: (v) {
                              if (v != null) setState(() => _slot = v);
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    savedAsync.when(
                      loading: () => const LinearProgressIndicator(),
                      error: (_, _) => const SizedBox.shrink(),
                      data: (list) {
                        if (_address == null && list.isNotEmpty) {
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            if (mounted && _address == null) {
                              setState(() => _address = list.first);
                            }
                          });
                        }
                        return OutlinedButton.icon(
                          onPressed: _pickAddress,
                          icon: const Icon(Icons.location_on_outlined),
                          label: Text(
                            _address == null
                                ? 'Pick Service Address on Map'
                                : '${_address!.label}: ${_address!.line1}, ${_address!.city}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _issueCtrl,
                      maxLines: 2,
                      decoration: const InputDecoration(
                        labelText: 'Issue / Service Notes',
                        hintText: 'e.g., Low RO water flow or annual filter change',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) => (v == null || v.trim().length < 5)
                          ? 'Describe issue (min 5 chars)'
                          : null,
                    ),
                    if (_feedback != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        _feedback!,
                        style: TextStyle(
                          color: _feedback!.startsWith('Service booked')
                              ? Colors.teal
                              : Colors.red,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),
                    FilledButton(
                      onPressed: _submitting ? null : _submitBooking,
                      child: _submitting
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text('Book Service Visit'),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 20),
          Text(
            'My Service Requests',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          StreamBuilder<QuerySnapshot<Map<String, dynamic>>>(
            stream: bookingsStream,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator());
              }
              final docs = snapshot.data?.docs ?? const [];
              if (docs.isEmpty) {
                return const Card(
                  child: Padding(
                    padding: EdgeInsets.all(16),
                    child: Text('No service tickets raised yet.'),
                  ),
                );
              }
              return Column(
                children: docs.map((doc) {
                  final d = doc.data();
                  return Card(
                    child: ListTile(
                      title: Text(
                        '${d['type']} • ${d['bookingId'] ?? doc.id}',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      subtitle: Text(
                        '${d['preferredDate']} (${d['preferredSlot']})\n${d['customerNote'] ?? d['issueNotes']}',
                      ),
                      isThreeLine: true,
                      trailing: Chip(
                        label: Text(d['state']?.toString() ?? 'REQUESTED'),
                        visualDensity: VisualDensity.compact,
                      ),
                    ),
                  );
                }).toList(),
              );
            },
          ),
        ],
      ),
    );
  }
}
