import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/state/auth_controller.dart';

class DealerApplyScreen extends ConsumerStatefulWidget {
  final String defaultPhone;
  final String? initialBusinessName;

  const DealerApplyScreen({
    super.key,
    required this.defaultPhone,
    this.initialBusinessName,
  });

  @override
  ConsumerState<DealerApplyScreen> createState() => _DealerApplyScreenState();
}

class _DealerApplyScreenState extends ConsumerState<DealerApplyScreen> {
  final _formKey = GlobalKey<FormState>();
  late TextEditingController _businessCtrl;
  final _gstCtrl = TextEditingController();
  late TextEditingController _phoneCtrl;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _businessCtrl = TextEditingController(text: widget.initialBusinessName ?? '');
    _phoneCtrl = TextEditingController(text: widget.defaultPhone);
  }

  @override
  void dispose() {
    _businessCtrl.dispose();
    _gstCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      await ref.read(apiClientProvider).post('/api/dealers/apply', {
        'businessName': _businessCtrl.text.trim(),
        if (_gstCtrl.text.trim().isNotEmpty) 'gstNumber': _gstCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
      });
      if (mounted) {
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Apply as B2B Dealer')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Unlock Wholesale Bulk Pricing',
                style: Theme.of(context)
                    .textTheme
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 6),
              const Text(
                'Your application enters pending status until reviewed by an AquaPure administrator.',
              ),
              const SizedBox(height: 20),
              TextFormField(
                controller: _businessCtrl,
                decoration: const InputDecoration(
                  labelText: 'Registered Business / Shop Name',
                  border: OutlineInputBorder(),
                ),
                validator: (v) =>
                    (v == null || v.trim().length < 2) ? 'Enter business name' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _gstCtrl,
                decoration: const InputDecoration(
                  labelText: 'GST Number (Optional)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'Business Contact Phone',
                  border: OutlineInputBorder(),
                ),
                validator: (v) => (v == null || v.trim().length < 10)
                    ? 'Enter valid 10-15 digit phone'
                    : null,
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(_error!, style: const TextStyle(color: Colors.red)),
              ],
              const SizedBox(height: 20),
              FilledButton(
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                onPressed: _submitting ? null : _submit,
                child: _submitting
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Submit Dealer Application'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
