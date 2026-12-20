import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../../core/utils/money_formatter.dart';
import '../../addresses/data/address_repository.dart';
import '../../addresses/models/saved_address.dart';
import '../../addresses/screens/map_address_picker_screen.dart';
import '../../auth/models/user_profile.dart';
import '../../auth/state/auth_controller.dart';
import '../../cart/state/cart_controller.dart';
import '../../catalog/data/product_repository.dart';
import '../services/razorpay_checkout_service.dart';

class CheckoutScreen extends ConsumerStatefulWidget {
  final UserProfile profile;

  const CheckoutScreen({super.key, required this.profile});

  @override
  ConsumerState<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends ConsumerState<CheckoutScreen> {
  final RazorpayCheckoutService _rzService = RazorpayCheckoutService();
  SavedAddress? _selectedAddress;
  late String _idempotencyKey;
  String? _activeCheckoutId;
  bool _busy = false;
  String? _error;
  String? _finalizedOrderId;

  @override
  void initState() {
    super.initState();
    _idempotencyKey = _newIdempotencyKey();
    _rzService.attachHandlers(
      onSuccess: _handlePaymentSuccess,
      onError: _handlePaymentError,
      onExternalWallet: (_) {},
    );
  }

  String _newIdempotencyKey() {
    final rng = Random.secure();
    final suffix = List.generate(12, (_) => rng.nextInt(16).toRadixString(16)).join();
    return 'chk_${DateTime.now().millisecondsSinceEpoch}_$suffix';
  }

  @override
  void dispose() {
    _rzService.dispose();
    super.dispose();
  }

  Future<void> _pickOnMap() async {
    final picked = await Navigator.of(context).push<SavedAddress>(
      MaterialPageRoute(
        builder: (_) => MapAddressPickerScreen(
          defaultRecipient: widget.profile.name,
          defaultPhone: widget.profile.phone.isNotEmpty
              ? widget.profile.phone
              : '+919876543210',
          initialAddress: _selectedAddress,
        ),
      ),
    );
    if (picked != null && mounted) {
      await ref
          .read(addressRepositoryProvider)
          .saveAddress(widget.profile.uid, picked);
      setState(() {
        _selectedAddress = picked;
        _idempotencyKey = _newIdempotencyKey();
      });
    }
  }

  Future<void> _startPayment() async {
    final items = ref.read(cartControllerProvider(widget.profile.uid));
    if (items.isEmpty) return;

    final addr = _selectedAddress;
    if (addr == null) {
      setState(() => _error = 'Please pick or select a delivery address on the map.');
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final api = ref.read(apiClientProvider);
      final resp = await api.post('/api/checkout/create', {
        'idempotencyKey': _idempotencyKey,
        'items': items.map((i) => {'sku': i.sku, 'qty': i.qty}).toList(),
        'address': addr.toCheckoutPayload(),
      });

      final checkout = resp['checkout'] as Map<String, dynamic>;
      _activeCheckoutId = checkout['checkoutId'] as String;
      final providerOrderId = checkout['providerOrderId'] as String;
      final keyId = checkout['razorpayKeyId'] as String;
      final amountPaise = (checkout['amountPaise'] as num).toInt();

      _rzService.openCheckout(
        keyId: keyId,
        providerOrderId: providerOrderId,
        amountPaise: amountPaise,
        customerName: addr.recipient,
        customerEmail: widget.profile.email,
        customerPhone: addr.phone,
        description: '${items.length} AquaPure item(s)',
      );
    } catch (e) {
      setState(() {
        _error = e.toString();
        _busy = false;
      });
    }
  }

  Future<void> _handlePaymentSuccess(PaymentSuccessResponse response) async {
    final checkoutId = _activeCheckoutId;
    if (!mounted || checkoutId == null) return;

    try {
      final api = ref.read(apiClientProvider);
      final resp = await api.post('/api/checkout/verify', {
        'checkoutId': checkoutId,
        'razorpayOrderId': response.orderId ?? '',
        'razorpayPaymentId': response.paymentId ?? '',
        'razorpaySignature': response.signature ?? '',
      });

      final result = resp['result'] as Map<String, dynamic>;
      final orderId = result['orderId']?.toString();
      if (orderId != null && orderId.isNotEmpty) {
        await ref.read(cartControllerProvider(widget.profile.uid).notifier).clearCart();
      }
      setState(() {
        _finalizedOrderId = orderId;
        _busy = false;
        _error = null;
      });
    } catch (e) {
      setState(() {
        _error = 'Verification error: $e';
        _busy = false;
      });
    }
  }

  void _handlePaymentError(PaymentFailureResponse response) {
    if (!mounted) return;
    setState(() {
      _error = 'Payment not completed: ${response.message ?? response.code}';
      _busy = false;
    });
  }

  Future<void> _recoverCheckoutStatus() async {
    final checkoutId = _activeCheckoutId;
    if (checkoutId == null) return;
    setState(() => _busy = true);
    try {
      final resp = await ref
          .read(apiClientProvider)
          .post('/api/checkout/$checkoutId/reconcile', {});
      final orderId = resp['orderId']?.toString();
      if (orderId != null && orderId.isNotEmpty) {
        await ref.read(cartControllerProvider(widget.profile.uid).notifier).clearCart();
        setState(() {
          _finalizedOrderId = orderId;
          _error = null;
        });
      } else {
        setState(() => _error = 'Current checkout state: ${resp['status']}');
      }
    } catch (e) {
      setState(() => _error = 'Status check failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = ref.watch(cartControllerProvider(widget.profile.uid));
    final savedAsync = ref.watch(savedAddressesProvider(widget.profile.uid));
    final liveProducts = ref.watch(activeProductsProvider).valueOrNull ?? const [];
    final liveWholesale = ref.watch(wholesalePricesProvider).valueOrNull ?? const {};
    final liveBySku = {for (final p in liveProducts) p.sku: p};

    int totalPaise = 0;
    bool hasQuoteWarning = false;
    final lineQuotes = items.map((item) {
      final live = liveBySku[item.sku];
      final ws = liveWholesale[item.sku];
      final liveUnitPaise = live == null
          ? item.unitPricePaise
          : (widget.profile.isApprovedDealer && ws != null
              ? ws.wholesalePricePaise
              : live.retailPricePaise);
      final inactiveOrShort =
          liveProducts.isNotEmpty && (live == null || !live.active || live.availableStock < item.qty);
      final priceChanged = live != null && liveUnitPaise != item.unitPricePaise;
      if (inactiveOrShort || priceChanged) hasQuoteWarning = true;
      final linePaise = liveUnitPaise * item.qty;
      totalPaise += linePaise;
      return (
        item: item,
        liveUnitPaise: liveUnitPaise,
        linePaise: linePaise,
        inactiveOrShort: inactiveOrShort,
        priceChanged: priceChanged,
      );
    }).toList();

    if (_finalizedOrderId != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Order Confirmed')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.check_circle_rounded, color: Colors.teal, size: 76),
                const SizedBox(height: 16),
                Text(
                  'Razorpay Test Payment Verified!',
                  style: Theme.of(context)
                      .textTheme
                      .titleLarge
                      ?.copyWith(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                SelectableText(
                  'Order ID: $_finalizedOrderId',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: Colors.teal,
                  ),
                ),
                const SizedBox(height: 24),
                FilledButton(
                  onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
                  child: const Text('Continue Shopping'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Checkout')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Delivery Address',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          savedAsync.when(
            loading: () => const LinearProgressIndicator(),
            error: (e, _) => Text('Address error: $e'),
            data: (addresses) {
              if (_selectedAddress == null && addresses.isNotEmpty) {
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted && _selectedAddress == null) {
                    setState(() => _selectedAddress = addresses.first);
                  }
                });
              }

              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_selectedAddress != null)
                    Card(
                      child: ListTile(
                        leading: const Icon(Icons.location_on, color: Colors.teal),
                        title: Text(
                          '${_selectedAddress!.label} • ${_selectedAddress!.recipient}',
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        subtitle: Text(
                          '${_selectedAddress!.line1}, ${_selectedAddress!.city} - ${_selectedAddress!.pin}\n(${_selectedAddress!.latitude.toStringAsFixed(4)}, ${_selectedAddress!.longitude.toStringAsFixed(4)})',
                        ),
                        isThreeLine: true,
                      ),
                    ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: _pickOnMap,
                    icon: const Icon(Icons.map_outlined),
                    label: Text(
                      _selectedAddress == null
                          ? 'Pick Delivery Location on Map'
                          : 'Change Pin / Add New Address on Map',
                    ),
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 20),
          Text(
            'Order Summary (${items.length} item types)',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                children: [
                  ...lineQuotes.map(
                    (q) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${q.item.qty} × ${q.item.name}'),
                                if (q.priceChanged)
                                  Text(
                                    'Updated quote: ${MoneyFormatter.formatPaise(q.liveUnitPaise)}/unit',
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: Colors.amber.shade800,
                                    ),
                                  ),
                                if (q.inactiveOrShort)
                                  const Text(
                                    'Unavailable or insufficient stock',
                                    style: TextStyle(fontSize: 11, color: Colors.red),
                                  ),
                              ],
                            ),
                          ),
                          Text(
                            MoneyFormatter.formatPaise(q.linePaise),
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (hasQuoteWarning)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        'Server verifies authoritative prices and stock before payment.',
                        style: TextStyle(fontSize: 11, color: Colors.amber.shade900),
                      ),
                    ),
                  const Divider(height: 20),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Total (Test Mode)',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                      ),
                      Text(
                        MoneyFormatter.formatPaise(totalPaise),
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 18,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: Colors.red)),
            if (_activeCheckoutId != null)
              TextButton(
                onPressed: _busy ? null : _recoverCheckoutStatus,
                child: const Text('Check / Recover Order Status'),
              ),
          ],
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: Colors.teal.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.teal.withValues(alpha: 0.25)),
            ),
            child: const Row(
              children: [
                Icon(Icons.verified_user_outlined, size: 18, color: Colors.teal),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Razorpay Test Mode active — zero real charge, server-verified capture.',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
            onPressed: _busy || items.isEmpty ? null : _startPayment,
            child: _busy
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(
                    'Pay ${MoneyFormatter.formatPaise(totalPaise)} with Razorpay Test',
                  ),
          ),
        ],
      ),
    );
  }
}
