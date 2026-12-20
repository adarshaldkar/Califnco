import 'package:razorpay_flutter/razorpay_flutter.dart';

class RazorpayCheckoutService {
  final Razorpay _razorpay = Razorpay();

  void attachHandlers({
    required void Function(PaymentSuccessResponse) onSuccess,
    required void Function(PaymentFailureResponse) onError,
    required void Function(ExternalWalletResponse) onExternalWallet,
  }) {
    _razorpay.clear();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, onSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, onError);
    _razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, onExternalWallet);
  }

  void openCheckout({
    required String keyId,
    required String providerOrderId,
    required int amountPaise,
    required String customerName,
    required String customerEmail,
    required String customerPhone,
    required String description,
  }) {
    _razorpay.open({
      'key': keyId,
      'order_id': providerOrderId,
      'amount': amountPaise,
      'currency': 'INR',
      'name': 'AquaPure Commerce',
      'description': description,
      'prefill': {
        'name': customerName,
        'email': customerEmail,
        'contact': customerPhone,
      },
      'theme': {
        'color': '#0D9488',
      },
    });
  }

  void dispose() {
    _razorpay.clear();
  }
}
