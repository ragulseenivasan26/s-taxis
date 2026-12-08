import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_theme.dart';
import 'choose_on_map_screen.dart';
import 'map_fare_screen.dart';

class _Place {
  _Place(this.address, this.point);
  final String address;
  final LatLng point;
}

class RentalPackageOption {
  const RentalPackageOption(this.id, this.label, this.price);
  final String id; // matches backend RentalPackage enum values
  final String label;
  final double price;
}

const List<RentalPackageOption> kRentalPackages = [
  RentalPackageOption('2hr_20km', '2 hrs • 20 km', 540),
  RentalPackageOption('3hr_30km', '3 hrs • 30 km', 820),
  RentalPackageOption('4hr_40km', '4 hrs • 40 km', 1060),
  RentalPackageOption('5hr_50km', '5 hrs • 50 km', 1350),
];

/// Wireframe screen 2: "Where are you going?" — typed from/to fields with
/// address-search suggestions, plus "Choose on map" as the tap-based
/// alternative. Also hosts the trip-type choice (One-way / Round-trip /
/// Rental), since Rental changes the shape of this screen: no destination
/// is needed, a rental package is picked instead.
class AddressPickerScreen extends StatefulWidget {
  const AddressPickerScreen({super.key});

  @override
  State<AddressPickerScreen> createState() => _AddressPickerScreenState();
}

class _AddressPickerScreenState extends State<AddressPickerScreen> {
  final _fromController = TextEditingController();
  final _toController = TextEditingController();

  _Place? _pickup;
  _Place? _destination;
  String _tripType = 'one_way'; // 'one_way' | 'round_trip' | 'rental'
  String? _selectedRentalPackageId;

  List<_Place> _suggestions = [];
  bool _suggestionsForFrom = true;
  Timer? _debounce;
  bool _isLocating = false;
  bool _isContinuing = false;
  String? _continueError;
  String? _geocodeServiceError;

  bool get _isRental => _tripType == 'rental';

  @override
  void initState() {
    super.initState();
    _useCurrentLocationForPickup();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _fromController.dispose();
    _toController.dispose();
    super.dispose();
  }

  Future<void> _useCurrentLocationForPickup() async {
    setState(() => _isLocating = true);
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
      final point = LatLng(position.latitude, position.longitude);
      final response = await ApiClient.instance
          .get('/geocode/reverse?lat=${point.latitude}&lng=${point.longitude}');
      String address = '${point.latitude.toStringAsFixed(4)}, ${point.longitude.toStringAsFixed(4)}';
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        address = data['address'] as String? ?? address;
      }
      if (!mounted) return;
      setState(() {
        _pickup = _Place(address, point);
        _fromController.text = address;
      });
    } catch (_) {
      // No GPS / permission denied — fine, user can type or use the map.
    } finally {
      if (mounted) setState(() => _isLocating = false);
    }
  }

  void _onQueryChanged(String query, {required bool isFrom}) {
    _debounce?.cancel();
    if (query.trim().length < 3) {
      setState(() => _suggestions = []);
      return;
    }
    _debounce = Timer(const Duration(milliseconds: 400), () => _search(query, isFrom: isFrom));
  }

  Future<void> _search(String query, {required bool isFrom}) async {
    try {
      final response =
          await ApiClient.instance.get('/geocode/search?q=${Uri.encodeQueryComponent(query)}');
      if (response.statusCode != 200 || !mounted) return;
      final results = jsonDecode(response.body) as List<dynamic>;
      setState(() {
        _suggestionsForFrom = isFrom;
        _suggestions = results
            .map((r) => _Place(
                  r['display_name'] as String,
                  LatLng((r['lat'] as num).toDouble(), (r['lng'] as num).toDouble()),
                ))
            .toList();
      });
    } catch (_) {
      // Leave suggestions as-is; address search is best-effort.
    }
  }

  void _pickSuggestion(_Place place) {
    setState(() {
      if (_suggestionsForFrom) {
        _pickup = place;
        _fromController.text = place.address;
      } else {
        _destination = place;
        _toController.text = place.address;
      }
      _suggestions = [];
    });
  }

  Future<void> _chooseOnMap() async {
    final result = await Navigator.of(context).push<Map<String, dynamic>>(
      MaterialPageRoute(builder: (_) => const ChooseOnMapScreen()),
    );
    if (result == null || !mounted) return;
    setState(() {
      _pickup = _Place(result['pickupAddress'] as String, result['pickup'] as LatLng);
      _destination = _Place(result['destinationAddress'] as String, result['destination'] as LatLng);
      _fromController.text = _pickup!.address;
      _toController.text = _destination!.address;
    });
  }

  Future<_Place?> _geocodeTypedText(String text) async {
    if (text.trim().isEmpty) return null;
    try {
      final response =
          await ApiClient.instance.get('/geocode/search?q=${Uri.encodeQueryComponent(text)}');
      if (response.statusCode == 502 || response.statusCode == 500) {
        _geocodeServiceError = 'Address search is down: ${response.body}';
        return null;
      }
      if (response.statusCode != 200) return null;
      final results = jsonDecode(response.body) as List<dynamic>;
      if (results.isEmpty) return null;
      final first = results.first as Map<String, dynamic>;
      return _Place(
        first['display_name'] as String,
        LatLng((first['lat'] as num).toDouble(), (first['lng'] as num).toDouble()),
      );
    } catch (e) {
      _geocodeServiceError = 'Could not reach the backend: $e';
      return null;
    }
  }

  Future<void> _continue() async {
    setState(() {
      _isContinuing = true;
      _continueError = null;
      _geocodeServiceError = null;
    });
    try {
      _pickup ??= await _geocodeTypedText(_fromController.text);

      if (_geocodeServiceError != null) {
        setState(() => _continueError = _geocodeServiceError);
        return;
      }
      if (_pickup == null) {
        setState(() => _continueError = "Couldn't find that pickup address — try a different "
            "wording, tap a suggestion, or use Choose on map.");
        return;
      }

      if (_isRental) {
        if (_selectedRentalPackageId == null) {
          setState(() => _continueError = 'Pick a rental package to continue.');
          return;
        }
        if (!mounted) return;
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => MapFareScreen(
              pickup: _pickup!.point,
              pickupAddress: _pickup!.address,
              destination: null,
              destinationAddress: null,
              tripType: 'rental',
              rentalPackageId: _selectedRentalPackageId,
            ),
          ),
        );
        return;
      }

      _destination ??= await _geocodeTypedText(_toController.text);
      if (_geocodeServiceError != null) {
        setState(() => _continueError = _geocodeServiceError);
        return;
      }
      if (_destination == null) {
        setState(() => _continueError = "Couldn't find that destination — try a different "
            "wording, tap a suggestion, or use Choose on map.");
        return;
      }

      if (!mounted) return;
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => MapFareScreen(
            pickup: _pickup!.point,
            pickupAddress: _pickup!.address,
            destination: _destination!.point,
            destinationAddress: _destination!.address,
            tripType: _tripType,
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _isContinuing = false);
    }
  }

  bool get _canContinue {
    if (_isContinuing) return false;
    if (_fromController.text.trim().isEmpty) return false;
    if (_isRental) return _selectedRentalPackageId != null;
    return _toController.text.trim().isNotEmpty;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Where are you going?')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'one_way', label: Text('One-way')),
                ButtonSegment(value: 'round_trip', label: Text('Round trip')),
                ButtonSegment(value: 'rental', label: Text('Rental')),
              ],
              selected: {_tripType},
              onSelectionChanged: (selection) => setState(() {
                _tripType = selection.first;
                _continueError = null;
              }),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              children: [
                Row(
                  children: [
                    const Icon(Icons.circle, size: 12, color: AppColors.success),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _fromController,
                        decoration: InputDecoration(
                          hintText: 'Where from?',
                          suffixIcon: _isLocating
                              ? const Padding(
                                  padding: EdgeInsets.all(12),
                                  child: SizedBox(
                                    height: 16,
                                    width: 16,
                                    child: CircularProgressIndicator(strokeWidth: 2),
                                  ),
                                )
                              : IconButton(
                                  icon: const Icon(Icons.my_location),
                                  onPressed: _useCurrentLocationForPickup,
                                ),
                        ),
                        onChanged: (v) {
                          setState(() {
                            _pickup = null;
                            _continueError = null;
                          });
                          _onQueryChanged(v, isFrom: true);
                        },
                      ),
                    ),
                  ],
                ),
                if (!_isRental) ...[
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      const Icon(Icons.circle, size: 12, color: AppColors.error),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _toController,
                          decoration: const InputDecoration(hintText: 'Where to?'),
                          onChanged: (v) {
                            setState(() {
                              _destination = null;
                              _continueError = null;
                            });
                            _onQueryChanged(v, isFrom: false);
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.map_outlined),
                      label: const Text('Choose on map'),
                      onPressed: _chooseOnMap,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const Divider(height: 1),
          if (_isRental)
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                children: [
                  const Padding(
                    padding: EdgeInsets.only(bottom: 8),
                    child: Text('Choose a rental package (Sedan only)',
                        style: TextStyle(fontWeight: FontWeight.w600)),
                  ),
                  ...kRentalPackages.map((pkg) => Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        color: _selectedRentalPackageId == pkg.id
                            ? AppColors.checkeredYellow.withOpacity(0.25)
                            : Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                          side: BorderSide(
                            color: _selectedRentalPackageId == pkg.id
                                ? AppColors.checkeredYellow
                                : Colors.grey.shade300,
                            width: 2,
                          ),
                        ),
                        child: ListTile(
                          onTap: () => setState(() => _selectedRentalPackageId = pkg.id),
                          leading: const Icon(Icons.schedule),
                          title: Text(pkg.label),
                          trailing: Text('Rs.${pkg.price.toStringAsFixed(0)}',
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                        ),
                      )),
                ],
              ),
            )
          else
            Expanded(
              child: ListView.builder(
                itemCount: _suggestions.length,
                itemBuilder: (context, i) {
                  final place = _suggestions[i];
                  return ListTile(
                    leading: const Icon(Icons.location_on_outlined),
                    title: Text(place.address, maxLines: 2, overflow: TextOverflow.ellipsis),
                    onTap: () => _pickSuggestion(place),
                  );
                },
              ),
            ),
          if (_isRental || _suggestions.isEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_continueError != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(_continueError!, style: const TextStyle(color: AppColors.error)),
                    )
                  else if (!_isRental &&
                      (_fromController.text.trim().isEmpty || _toController.text.trim().isEmpty))
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(
                        _fromController.text.trim().isEmpty
                            ? "Set 'Where from?' — type an address, tap the location icon, or use Choose on map."
                            : "Now set 'Where to?'.",
                        style: const TextStyle(color: Colors.grey),
                      ),
                    ),
                  ElevatedButton(
                    onPressed: _canContinue ? _continue : null,
                    child: _isContinuing
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : const Text('Continue'),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}