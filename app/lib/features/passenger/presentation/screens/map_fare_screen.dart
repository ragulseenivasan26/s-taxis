import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';
import 'address_picker_screen.dart' show kRentalPackages;
import 'finding_driver_screen.dart';

class _VehicleFare {
  _VehicleFare(this.type, this.label, this.fare, this.distanceKm, this.durationMinutes);
  final String type; // 'sedan' | 'suv'
  final String label;
  final double fare;
  final double distanceKm;
  final double durationMinutes;
}

/// Wireframe screen 3: route on the map, a vertical list of vehicle options
/// each showing its own fare, and the cash/Google-Pay choice.
///
/// Handles three trip types, set on the previous screen:
/// - one_way / round_trip: shows the route map, Sedan/SUV fare cards (with
///   an A/C toggle for SUV), same as before.
/// - rental: no destination, no route map — just confirms the chosen
///   package's fixed price for a Sedan.
class MapFareScreen extends StatefulWidget {
  const MapFareScreen({
    super.key,
    required this.pickup,
    required this.pickupAddress,
    required this.destination,
    required this.destinationAddress,
    this.tripType = 'one_way',
    this.rentalPackageId,
  });

  final LatLng pickup;
  final String pickupAddress;
  final LatLng? destination;
  final String? destinationAddress;
  final String tripType; // 'one_way' | 'round_trip' | 'rental'
  final String? rentalPackageId;

  @override
  State<MapFareScreen> createState() => _MapFareScreenState();
}

class _MapFareScreenState extends State<MapFareScreen> {
  final MapController _mapController = MapController();
  List<LatLng> _routePoints = [];
  List<_VehicleFare> _fares = [];
  String? _selectedVehicleType;
  String _paymentMethod = 'cash';
  bool _ac = false;
  bool _isLoading = true;
  bool _isBooking = false;
  String? _error;

  static const _vehicleLabels = {'sedan': 'Sedan', 'suv': 'SUV'};

  bool get _isRental => widget.tripType == 'rental';

  @override
  void initState() {
    super.initState();
    _loadFares();
  }

  Future<void> _loadFares() async {
    setState(() {
      _isLoading = true;
      _error = null;
      _fares = [];
    });
    try {
      if (_isRental) {
        // Rental is Sedan-only and skips route calculation entirely — the
        // backend just looks up the package's fixed price.
        final response = await ApiClient.instance.post('/bookings/estimate-fare', {
          'pickup': {'lat': widget.pickup.latitude, 'lng': widget.pickup.longitude},
          'pickup_address': widget.pickupAddress,
          'vehicle_type': 'sedan',
          'trip_type': 'rental',
          'rental_package': widget.rentalPackageId,
        });
        if (response.statusCode != 200) throw Exception(response.body);
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        setState(() {
          _fares = [
            _VehicleFare(
              'sedan',
              'Sedan (rental)',
              (data['estimated_fare'] as num).toDouble(),
              (data['distance_km'] as num).toDouble(),
              (data['duration_minutes'] as num).toDouble(),
            ),
          ];
          _selectedVehicleType = 'sedan';
        });
        return;
      }

      final results = <_VehicleFare>[];
      for (final type in _vehicleLabels.keys) {
        final response = await ApiClient.instance.post('/bookings/estimate-fare', {
          'pickup': {'lat': widget.pickup.latitude, 'lng': widget.pickup.longitude},
          'pickup_address': widget.pickupAddress,
          'destination': {'lat': widget.destination!.latitude, 'lng': widget.destination!.longitude},
          'destination_address': widget.destinationAddress,
          'vehicle_type': type,
          'trip_type': widget.tripType,
          'ac': type == 'suv' ? _ac : false,
        });
        if (response.statusCode != 200) {
          throw Exception(response.body);
        }
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        results.add(_VehicleFare(
          type,
          _vehicleLabels[type]!,
          (data['estimated_fare'] as num).toDouble(),
          (data['distance_km'] as num).toDouble(),
          (data['duration_minutes'] as num).toDouble(),
        ));
        if (_routePoints.isEmpty && data['route_geometry'] != null) {
          final geometry = data['route_geometry'] as List<dynamic>;
          _routePoints = geometry
              .map((p) => LatLng((p[0] as num).toDouble(), (p[1] as num).toDouble()))
              .toList();
        }
      }
      setState(() {
        _fares = results;
        _selectedVehicleType ??= results.first.type;
      });
    } catch (e) {
      setState(() => _error = 'Could not get a fare estimate: $e');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _confirmBooking() async {
    if (_selectedVehicleType == null) return;
    setState(() {
      _isBooking = true;
      _error = null;
    });
    try {
      final body = <String, dynamic>{
        'pickup': {'lat': widget.pickup.latitude, 'lng': widget.pickup.longitude},
        'pickup_address': widget.pickupAddress,
        'vehicle_type': _selectedVehicleType,
        'payment_method': _paymentMethod,
        'trip_type': widget.tripType,
      };
      if (_isRental) {
        body['rental_package'] = widget.rentalPackageId;
      } else {
        body['destination'] = {'lat': widget.destination!.latitude, 'lng': widget.destination!.longitude};
        body['destination_address'] = widget.destinationAddress;
        body['ac'] = _selectedVehicleType == 'suv' ? _ac : false;
      }

      final response = await ApiClient.instance.post('/bookings/', body);
      if (response.statusCode != 200) {
        setState(() => _error = 'Could not book: ${response.body}');
        return;
      }
      final booking = jsonDecode(response.body) as Map<String, dynamic>;
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => FindingDriverScreen(bookingId: booking['id'] as String)),
      );
    } catch (e) {
      setState(() => _error = 'Could not reach the backend: $e');
    } finally {
      if (mounted) setState(() => _isBooking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bounds = !_isRental
        ? (_routePoints.isNotEmpty
            ? LatLngBounds.fromPoints(_routePoints)
            : LatLngBounds.fromPoints([widget.pickup, widget.destination!]))
        : null;

    return Scaffold(
      appBar: AppBar(title: const Text('Confirm your ride')),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                if (!_isRental)
                  SizedBox(
                    height: 260,
                    child: FlutterMap(
                      mapController: _mapController,
                      options: MapOptions(
                        initialCameraFit: CameraFit.bounds(
                          bounds: bounds!,
                          padding: const EdgeInsets.all(40),
                        ),
                      ),
                      children: [
                        TileLayer(
                          urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                          userAgentPackageName: 'com.example.s_taxi',
                        ),
                        if (_routePoints.isNotEmpty)
                          PolylineLayer(polylines: [
                            Polyline(points: _routePoints, color: AppColors.primaryRed, strokeWidth: 4),
                          ]),
                        MarkerLayer(markers: [
                          Marker(
                            point: widget.pickup,
                            width: 36,
                            height: 36,
                            child: const Icon(Icons.location_pin, color: Colors.green, size: 36),
                          ),
                          Marker(
                            point: widget.destination!,
                            width: 36,
                            height: 36,
                            child: const Icon(Icons.location_pin, color: AppColors.error, size: 36),
                          ),
                        ]),
                        const RichAttributionWidget(
                          attributions: [TextSourceAttribution('OpenStreetMap contributors')],
                        ),
                      ],
                    ),
                  ),
                if (_isRental)
                  Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Row(
                      children: [
                        const Icon(Icons.location_pin, color: Colors.green),
                        const SizedBox(width: 8),
                        Expanded(child: Text(widget.pickupAddress)),
                      ],
                    ),
                  ),
                if (_fares.isNotEmpty && !_isRental)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        '${_fares.first.distanceKm.toStringAsFixed(1)} km, about '
                        '${_fares.first.durationMinutes.round()} min'
                        '${widget.tripType == 'round_trip' ? ' (round trip)' : ''}',
                        style: const TextStyle(color: Colors.grey),
                      ),
                    ),
                  ),
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    children: [
                      ..._fares.map((fare) => _VehicleCard(
                            fare: fare,
                            selected: _selectedVehicleType == fare.type,
                            onTap: () => setState(() => _selectedVehicleType = fare.type),
                          )),
                      if (!_isRental && _selectedVehicleType == 'suv')
                        SwitchListTile(
                          title: const Text('A/C'),
                          value: _ac,
                          onChanged: (value) {
                            setState(() => _ac = value);
                            _loadFares(); // A/C changes the SUV per-km rate
                          },
                        ),
                      const SizedBox(height: 16),
                      const Text('Payment method', style: TextStyle(fontWeight: FontWeight.w600)),
                      const SizedBox(height: 8),
                      _PaymentOption(
                        icon: Icons.money,
                        label: 'Pay by cash',
                        selected: _paymentMethod == 'cash',
                        enabled: true,
                        onTap: () => setState(() => _paymentMethod = 'cash'),
                      ),
                      _PaymentOption(
                        icon: Icons.account_balance_wallet_outlined,
                        label: 'Pay by Google Pay',
                        selected: _paymentMethod == 'upi',
                        enabled: false, // held per PAYMENT_NOTES.md — no verification yet
                        badge: 'Coming soon',
                        onTap: () {},
                      ),
                      const SizedBox(height: 16),
                    ],
                  ),
                ),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Text(_error!, style: const TextStyle(color: AppColors.error)),
                  ),
                Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: ElevatedButton(
                    onPressed: _isBooking ? null : _confirmBooking,
                    child: _isBooking
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : const Text('Confirm booking'),
                  ),
                ),
              ],
            ),
    );
  }
}

class _VehicleCard extends StatelessWidget {
  const _VehicleCard({required this.fare, required this.selected, required this.onTap});

  final _VehicleFare fare;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      color: selected ? AppColors.checkeredYellow.withOpacity(0.25) : Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: selected ? AppColors.checkeredYellow : Colors.grey.shade300, width: 2),
      ),
      child: ListTile(
        onTap: onTap,
        leading: const Icon(Icons.local_taxi, size: 32),
        title: Text(fare.label, style: const TextStyle(fontWeight: FontWeight.bold)),
        subtitle: Text('${fare.distanceKm.toStringAsFixed(1)} km • ${fare.durationMinutes.round()} min'),
        trailing: Text('Rs.${fare.fare.toStringAsFixed(0)}',
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
      ),
    );
  }
}

class _PaymentOption extends StatelessWidget {
  const _PaymentOption({
    required this.icon,
    required this.label,
    required this.selected,
    required this.enabled,
    required this.onTap,
    this.badge,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final bool enabled;
  final String? badge;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: enabled ? 1 : 0.5,
      child: ListTile(
        onTap: enabled ? onTap : null,
        leading: Icon(icon),
        title: Text(label),
        trailing: badge != null
            ? Chip(label: Text(badge!), visualDensity: VisualDensity.compact)
            : Radio<bool>(value: true, groupValue: selected ? true : null, onChanged: (_) => onTap()),
      ),
    );
  }
}