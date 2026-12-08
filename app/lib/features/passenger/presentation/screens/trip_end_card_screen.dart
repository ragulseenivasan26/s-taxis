import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';
import 'passenger_home_screen.dart';

/// Wireframe's end card: pickup/destination, and "Paid Rs.119" once the
/// (mocked) trip is complete.
class TripEndCardScreen extends StatelessWidget {
  const TripEndCardScreen({super.key, required this.booking});

  final Map<String, dynamic> booking;

  @override
  Widget build(BuildContext context) {
    final paid = (booking['paid_amount'] as num?)?.toDouble() ?? 0;
    final driverName = booking['mock_driver_name'] as String?;
    final driverPhone = booking['mock_driver_phone'] as String?;
    final vehicleNumber = booking['mock_vehicle_number'] as String?;

    return Scaffold(
      appBar: AppBar(title: const Text('Trip complete')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Card(
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _AddressRow(
                        color: AppColors.success,
                        address: booking['pickup_address'] as String? ?? '',
                      ),
                      const Padding(
                        padding: EdgeInsets.only(left: 5),
                        child: SizedBox(height: 18, child: VerticalDivider(thickness: 1)),
                      ),
                      _AddressRow(
                        color: AppColors.error,
                        address: booking['destination_address'] as String? ?? '',
                      ),
                      const Divider(height: 28),
                      if (driverName != null) ...[
                        Text('Driver: $driverName', style: const TextStyle(fontWeight: FontWeight.w600)),
                        if (vehicleNumber != null) Text('Vehicle: $vehicleNumber'),
                        if (driverPhone != null) Text('Phone: $driverPhone'),
                        const SizedBox(height: 12),
                      ],
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text('Paid', style: TextStyle(fontSize: 16)),
                          Text(
                            'Rs.${paid.toStringAsFixed(0)}',
                            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const Spacer(),
              ElevatedButton(
                onPressed: () => Navigator.of(context).pushAndRemoveUntil(
                  MaterialPageRoute(builder: (_) => const PassengerHomeScreen()),
                  (route) => false,
                ),
                child: const Text('Done'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AddressRow extends StatelessWidget {
  const _AddressRow({required this.color, required this.address});

  final Color color;
  final String address;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Icon(Icons.circle, size: 10, color: color),
        ),
        const SizedBox(width: 10),
        Expanded(child: Text(address)),
      ],
    );
  }
}
