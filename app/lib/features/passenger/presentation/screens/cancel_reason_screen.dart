import 'package:flutter/material.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';

/// Wireframe's cancellation-reasons screen. Pops `true` if the booking was
/// cancelled, `false`/null if the user backed out without cancelling.
class CancelReasonScreen extends StatefulWidget {
  const CancelReasonScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  State<CancelReasonScreen> createState() => _CancelReasonScreenState();
}

class _CancelReasonScreenState extends State<CancelReasonScreen> {
  static const _reasons = [
    'Driver is taking too long',
    'Change of plans',
    'Wrong pickup location',
    'Got another vehicle',
    'Other',
  ];

  String _selected = _reasons.first;
  bool _isSubmitting = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _isSubmitting = true;
      _error = null;
    });
    try {
      final response = await ApiClient.instance
          .post('/bookings/${widget.bookingId}/cancel', {'reason': _selected});
      if (response.statusCode == 200) {
        if (mounted) Navigator.of(context).pop(true);
      } else {
        setState(() => _error = 'Could not cancel: ${response.body}');
      }
    } catch (e) {
      setState(() => _error = 'Could not reach the backend: $e');
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Why are you cancelling?')),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              children: _reasons
                  .map((reason) => RadioListTile<String>(
                        title: Text(reason),
                        value: reason,
                        groupValue: _selected,
                        onChanged: (value) => setState(() => _selected = value!),
                      ))
                  .toList(),
            ),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Text(_error!, style: const TextStyle(color: AppColors.error)),
            ),
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(false),
                    child: const Text("Don't cancel"),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _isSubmitting ? null : _submit,
                    child: _isSubmitting
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : const Text('Confirm cancel'),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
