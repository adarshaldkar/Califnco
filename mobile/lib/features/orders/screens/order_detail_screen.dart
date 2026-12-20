import 'package:flutter/material.dart';
import '../../../core/utils/money_formatter.dart';

class OrderDetailScreen extends StatelessWidget {
  final String orderId;
  final Map<String, dynamic> data;

  const OrderDetailScreen({
    super.key,
    required this.orderId,
    required this.data,
  });

  @override
  Widget build(BuildContext context) {
    final totalPaise = (data['totalPaise'] as num?)?.toInt() ?? 0;
    final orderStatus = data['orderStatus']?.toString() ?? 'PLACED';
    final paymentStatus = data['paymentStatus']?.toString() ?? 'PENDING';
    final paymentId = data['providerPaymentId']?.toString() ?? '';
    final buyerRole = data['buyerRole']?.toString() ?? 'customer';
    final items = (data['itemSnapshots'] as List<dynamic>?) ?? const [];
    final addr = data['addressSnapshot'] as Map<String, dynamic>?;

    return Scaffold(
      appBar: AppBar(title: Text(orderId)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Order Status', style: TextStyle(fontWeight: FontWeight.w600)),
                      Chip(label: Text(orderStatus)),
                    ],
                  ),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Payment Status', style: TextStyle(fontWeight: FontWeight.w600)),
                      Text(paymentStatus),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text('Buyer Tier: ${buyerRole.toUpperCase()}'),
                  if (paymentId.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text('Razorpay ID: $paymentId', style: const TextStyle(fontSize: 12)),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Text(
            'Items',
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
                  ...items.map((raw) {
                    final item = raw as Map<String, dynamic>;
                    final linePaise = (item['lineTotalPaise'] as num?)?.toInt() ?? 0;
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text('${item['qty']} × ${item['name']}'),
                          ),
                          Text(
                            MoneyFormatter.formatPaise(linePaise),
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    );
                  }),
                  const Divider(height: 20),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Total',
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
          if (addr != null) ...[
            const SizedBox(height: 14),
            Text(
              'Delivery Location',
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Card(
              child: ListTile(
                leading: const Icon(Icons.location_on_outlined, color: Colors.teal),
                title: Text('${addr['recipient'] ?? ''} • ${addr['phone'] ?? ''}'),
                subtitle: Text(
                  '${addr['line1'] ?? ''}, ${addr['city'] ?? ''}, ${addr['state'] ?? ''} - ${addr['pin'] ?? ''}\nCoords: ${addr['latitude']}, ${addr['longitude']}',
                ),
                isThreeLine: true,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
