import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../../core/utils/money_formatter.dart';
import '../../auth/models/user_profile.dart';
import '../../auth/state/auth_controller.dart';
import '../../catalog/models/product.dart';
import '../services/razorpay_checkout_service.dart';

class VerticalCheckoutScreen extends ConsumerStatefulWidget {
  final UserProfile profile;
  final Product product;
  final int unitPricePaise;
  final int quantity;

  const VerticalCheckoutScreen({
    super.key,
    required this.profile,
    required this.product,
    required this.unitPricePaise,
    required this.quantity,
  });

  @override
  ConsumerState<VerticalCheckoutScreen> createState() =>
      _VerticalCheckoutScreenState();
}

class _VerticalCheckoutScreenState
    extends ConsumerState<VerticalCheckoutScreen> {
  final _formKey = GlobalKey<FormState>();
  final _line1Ctrl = TextEditingController(text: '14 Anna Salai, Saidapet');
  final _cityCtrl = TextEditingController(text: 'Chennai');
  final _stateCtrl = TextEditingController(text: 'Tamil Nadu');
  final _pinCtrl = TextEditingController(text: '600015');

  final RazorpayCheckoutService _rzService = RazorpayCheckoutService();
  late String _idempotencyKey;
  String? _activeCheckoutId;
  bool _busy = false;
  String? _error;
  String? _finalizedOrderId;

  @override
  void initState() {
    super.initState();
    _idempotencyKey = _generateIdempotencyKey();
    _rzService.attachHandlers(
      onSuccess: _handlePaymentSuccess,
      onError: _handlePaymentError,
      onExternalWallet: (_) {},
    );
  }

  String _generateIdempotencyKey() {
    final rng = Random.secure();
    final suffix = List.generate(12, (_) => rng.nextInt(16).toRadixString(16)).join();
    return 'chk_${DateTime.now().millisecondsSinceEpoch}_$suffix';
  }

  @override
  void dispose() {
    _rzService.dispose();
    _line1Ctrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _pinCtrl.dispose();
    super.dispose();
  }

  Future<void> _startCheckout() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final api = ref.read(apiClientProvider);
      final resp = await api.post('/api/checkout/create', {
        'idempotencyKey': _idempotencyKey,
        'items': [
          {'sku': widget.product.sku, 'qty': widget.quantity},
        ],
        'address': {
          'label': 'Delivery',
          'recipient': widget.profile.name,
          'phone': widget.profile.phone.isNotEmpty
              ? widget.profile.phone
              : '+919876543210',
          'line1': _line1Ctrl.text.trim(),
          'city': _cityCtrl.text.trim(),
          'state': _stateCtrl.text.trim(),
          'pin': _pinCtrl.text.trim(),
          'latitude': 13.0213,
          'longitude': 80.2231,
        },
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
        customerName: widget.profile.name,
        customerEmail: widget.profile.email,
        customerPhone: widget.profile.phone,
        description: widget.product.name,
      );
    } catch (e) {
      setState(() {
        _error = e.toString();
        _busy = false;
      });
    }
  }

  Future<void> _handlePaymentSuccess(PaymentSuccessResponse response) async {
    if (!mounted) return;
    final checkoutId = _activeCheckoutId;
    if (checkoutId == null) {
      setState(() {
        _error = 'Missing checkout session ID.';
        _busy = false;
      });
      return;
    }

    try {
      final api = ref.read(apiClientProvider);
      final resp = await api.post('/api/checkout/verify', {
        'checkoutId': checkoutId,
        'razorpayOrderId': response.orderId ?? '',
        'razorpayPaymentId': response.paymentId ?? '',
        'razorpaySignature': response.signature ?? '',
      });
      final result = resp['result'] as Map<String, dynamic>;
      setState(() {
        _finalizedOrderId = result['orderId']?.toString();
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
      _error = 'Payment cancelled or failed: ${response.message ?? response.code}';
      _busy = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final totalPaise = widget.unitPricePaise * widget.quantity;

    if (_finalizedOrderId != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Order Confirmed')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.check_circle_rounded, color: Colors.teal, size: 72),
                const SizedBox(height: 16),
                Text(
                  'Payment Verified!',
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                ),
                const SizedBox(height: 8),
                SelectableText(
                  'Order ID: $_finalizedOrderId',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: Colors.teal.shade800,
                      ),
                ),
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Back to Catalog'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Test Checkout')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.product.name,
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${widget.quantity} × ${MoneyFormatter.formatPaise(widget.unitPricePaise)} = ${MoneyFormatter.formatPaise(totalPaise)}',
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _line1Ctrl,
                decoration: const InputDecoration(
                  labelText: 'Address Line',
                  border: OutlineInputBorder(),
                ),
                validator: (v) => (v == null || v.trim().length < 5) ? 'Required' : null,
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
                      validator: (v) =>
                          (v == null || v.trim().length < 2) ? 'Required' : null,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextFormField(
                      controller: _pinCtrl,
                      decoration: const InputDecoration(
                        labelText: 'PIN Code',
                        border: OutlineInputBorder(),
                      ),
                      validator: (v) =>
                          (v == null || !RegExp(r'^[1-9][0-9]{5}$').hasMatch(v.trim()))
                              ? '6-digit PIN'
                              : null,
                    ),
                  ),
                ],
              ),
              if (_error != null) ...[
                const SizedBox(height: 14),
                Text(_error!, style: const TextStyle(color: Colors.red)),
              ],
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _busy ? null : _startCheckout,
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
                child: _busy
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text('Pay ${MoneyFormatter.formatPaise(totalPaise)} (Razorpay Test)'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
