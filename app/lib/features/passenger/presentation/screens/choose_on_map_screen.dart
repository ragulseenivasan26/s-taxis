import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';

/// Wireframe's "Choose on map" option: tap once for pickup, again for
/// destination, then confirm. Pops with
/// `{'pickup': LatLng, 'pickupAddress': String, 'destination': LatLng,
///   'destinationAddress': String}` — or null if the user backs out.
class ChooseOnMapScreen extends StatefulWidget {
  const ChooseOnMapScreen({super.key});

  @override
  State<ChooseOnMapScreen> createState() => _ChooseOnMapScreenState();
}

class _ChooseOnMapScreenState extends State<ChooseOnMapScreen> {
  static const _defaultCenter = LatLng(9.1708, 77.8777); // Kovilpatti

  final MapController _mapController = MapController();
  LatLng? _pickup;
  LatLng? _destination;
  bool _isResolving = false;

  @override
  void initState() {
    super.initState();
    _centerOnCurrentLocation();
  }

  Future<void> _centerOnCurrentLocation() async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        final requested = await Geolocator.requestPermission();
        if (requested == LocationPermission.denied ||
            requested == LocationPermission.deniedForever) {
          return;
        }
      }
      final position = await Geolocator.getCurrentPosition();
      _mapController.move(LatLng(position.latitude, position.longitude), 15);
    } catch (_) {
      // Fine — stays centered on Kovilpatti.
    }
  }

  void _onMapTapped(LatLng point) {
    setState(() {
      if (_pickup == null) {
        _pickup = point;
      } else if (_destination == null) {
        _destination = point;
      } else {
        _pickup = point;
        _destination = null;
      }
    });
  }

  Future<String> _reverseGeocode(LatLng point) async {
    try {
      final response = await ApiClient.instance
          .get('/geocode/reverse?lat=${point.latitude}&lng=${point.longitude}');
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return data['address'] as String? ?? _coordsLabel(point);
      }
    } catch (_) {
      // Fall through to the coordinate label below.
    }
    return _coordsLabel(point);
  }

  String _coordsLabel(LatLng point) =>
      '${point.latitude.toStringAsFixed(4)}, ${point.longitude.toStringAsFixed(4)}';

  Future<void> _confirm() async {
    if (_pickup == null || _destination == null) return;
    setState(() => _isResolving = true);
    final pickupAddress = await _reverseGeocode(_pickup!);
    final destinationAddress = await _reverseGeocode(_destination!);
    if (!mounted) return;
    Navigator.of(context).pop({
      'pickup': _pickup,
      'pickupAddress': pickupAddress,
      'destination': _destination,
      'destinationAddress': destinationAddress,
    });
  }

  @override
  Widget build(BuildContext context) {
    final markers = <Marker>[
      if (_pickup != null)
        Marker(
          point: _pickup!,
          width: 40,
          height: 40,
          child: const Icon(Icons.location_pin, color: Colors.green, size: 40),
        ),
      if (_destination != null)
        Marker(
          point: _destination!,
          width: 40,
          height: 40,
          child: const Icon(Icons.location_pin, color: AppColors.error, size: 40),
        ),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Choose on map')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Text(
              _pickup == null
                  ? 'Tap the map to set your pickup point'
                  : _destination == null
                      ? 'Now tap the map to set your destination'
                      : 'Pickup and destination set',
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
          Expanded(
            child: FlutterMap(
              mapController: _mapController,
              options: MapOptions(
                initialCenter: _defaultCenter,
                initialZoom: 13,
                onTap: (tapPosition, point) => _onMapTapped(point),
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'com.example.s_taxi',
                ),
                MarkerLayer(markers: markers),
                const RichAttributionWidget(
                  attributions: [TextSourceAttribution('OpenStreetMap contributors')],
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: ElevatedButton(
              onPressed: (_pickup != null && _destination != null && !_isResolving)
                  ? _confirm
                  : null,
              child: _isResolving
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Confirm pickup & destination'),
            ),
          ),
        ],
      ),
    );
  }
}
