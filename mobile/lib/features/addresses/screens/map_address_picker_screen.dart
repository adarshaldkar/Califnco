import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../models/saved_address.dart';

class MapAddressPickerScreen extends StatefulWidget {
  final String defaultRecipient;
  final String defaultPhone;
  final SavedAddress? initialAddress;

  const MapAddressPickerScreen({
    super.key,
    required this.defaultRecipient,
    required this.defaultPhone,
    this.initialAddress,
  });

  @override
  State<MapAddressPickerScreen> createState() => _MapAddressPickerScreenState();
}

class _MapAddressPickerScreenState extends State<MapAddressPickerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _mapController = MapController();

  late TextEditingController _labelCtrl;
  late TextEditingController _recipientCtrl;
  late TextEditingController _phoneCtrl;
  late TextEditingController _line1Ctrl;
  late TextEditingController _cityCtrl;
  late TextEditingController _stateCtrl;
  late TextEditingController _pinCtrl;
  late LatLng _selectedPin;
  bool _tileLoadFailed = false;

  @override
  void initState() {
    super.initState();
    final init = widget.initialAddress;
    _labelCtrl = TextEditingController(text: init?.label ?? 'Home');
    _recipientCtrl = TextEditingController(
      text: init?.recipient ?? widget.defaultRecipient,
    );
    _phoneCtrl = TextEditingController(
      text: init?.phone ?? widget.defaultPhone,
    );
    _line1Ctrl = TextEditingController(
      text: init?.line1 ?? '14 Anna Salai, Saidapet',
    );
    _cityCtrl = TextEditingController(text: init?.city ?? 'Chennai');
    _stateCtrl = TextEditingController(text: init?.state ?? 'Tamil Nadu');
    _pinCtrl = TextEditingController(text: init?.pin ?? '600015');
    _selectedPin = LatLng(
      init?.latitude ?? 13.0213,
      init?.longitude ?? 80.2231,
    );
  }

  @override
  void dispose() {
    _labelCtrl.dispose();
    _recipientCtrl.dispose();
    _phoneCtrl.dispose();
    _line1Ctrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _pinCtrl.dispose();
    _mapController.dispose();
    super.dispose();
  }

  void _confirmSelection() {
    if (!_formKey.currentState!.validate()) return;
    final address = SavedAddress(
      id: widget.initialAddress?.id ?? '',
      label: _labelCtrl.text.trim(),
      recipient: _recipientCtrl.text.trim(),
      phone: _phoneCtrl.text.trim(),
      line1: _line1Ctrl.text.trim(),
      city: _cityCtrl.text.trim(),
      state: _stateCtrl.text.trim(),
      pin: _pinCtrl.text.trim(),
      latitude: _selectedPin.latitude,
      longitude: _selectedPin.longitude,
      isDefault: widget.initialAddress?.isDefault ?? true,
    );
    Navigator.of(context).pop(address);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Pick Delivery Location')),
      body: Column(
        children: [
          SizedBox(
            height: 260,
            child: Stack(
              children: [
                FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: _selectedPin,
                    initialZoom: 14.5,
                    onTap: (_, point) {
                      setState(() => _selectedPin = point);
                    },
                  ),
                  children: [
                    TileLayer(
                      urlTemplate:
                          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.califnco.aquapure_commerce',
                      maxZoom: 18,
                      errorTileCallback: (_, _, _) {
                        if (mounted && !_tileLoadFailed) {
                          setState(() => _tileLoadFailed = true);
                        }
                      },
                    ),
                    MarkerLayer(
                      markers: [
                        Marker(
                          point: _selectedPin,
                          width: 44,
                          height: 44,
                          child: const Icon(
                            Icons.location_pin,
                            size: 44,
                            color: Color(0xFF0D9488),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                Positioned(
                  bottom: 8,
                  right: 8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.88),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: const Text(
                      '© OpenStreetMap contributors',
                      style: TextStyle(fontSize: 10, color: Colors.black87),
                    ),
                  ),
                ),
                Positioned(
                  top: 10,
                  left: 12,
                  right: 12,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: Theme.of(context)
                          .colorScheme
                          .surface
                          .withValues(alpha: 0.92),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      _tileLoadFailed
                          ? 'Map tiles offline — enter address manually below or confirm coordinates (${_selectedPin.latitude.toStringAsFixed(4)}, ${_selectedPin.longitude.toStringAsFixed(4)})'
                          : 'Tap map to place pin • ${_selectedPin.latitude.toStringAsFixed(4)}, ${_selectedPin.longitude.toStringAsFixed(4)}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: _labelCtrl,
                            decoration: const InputDecoration(
                              labelText: 'Label (Home/Office)',
                              border: OutlineInputBorder(),
                            ),
                            validator: (v) =>
                                (v == null || v.trim().isEmpty) ? 'Required' : null,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: TextFormField(
                            controller: _pinCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(
                              labelText: 'PIN Code',
                              border: OutlineInputBorder(),
                            ),
                            validator: (v) =>
                                (v == null || !SavedAddress.isValidPin(v))
                                    ? '6-digit PIN'
                                    : null,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _recipientCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Recipient Name',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) => (v == null || v.trim().length < 2)
                          ? 'Enter recipient'
                          : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: const InputDecoration(
                        labelText: 'Contact Phone',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) =>
                          (v == null || !SavedAddress.isValidPhone(v))
                              ? 'Valid 10-15 digit phone'
                              : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _line1Ctrl,
                      decoration: const InputDecoration(
                        labelText: 'Street / Building Address',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) => (v == null || v.trim().length < 5)
                          ? 'Enter street address'
                          : null,
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: _cityCtrl,
                            decoration: const InputDecoration(
                              labelText: 'City',
                              border: OutlineInputBorder(),
                            ),
                            validator: (v) => (v == null || v.trim().length < 2)
                                ? 'Required'
                                : null,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: TextFormField(
                            controller: _stateCtrl,
                            decoration: const InputDecoration(
                              labelText: 'State',
                              border: OutlineInputBorder(),
                            ),
                            validator: (v) => (v == null || v.trim().length < 2)
                                ? 'Required'
                                : null,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    FilledButton.icon(
                      style: FilledButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                      ),
                      onPressed: _confirmSelection,
                      icon: const Icon(Icons.add_location_alt_outlined),
                      label: const Text('Confirm Pin & Address'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
