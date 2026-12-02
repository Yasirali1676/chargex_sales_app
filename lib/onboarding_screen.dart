import 'dart:async';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

import 'app_state.dart';
import 'common.dart';
import 'data/pakistan_cities_by_province.dart';
import 'models/api_response.dart';
import 'utils/registration_password.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key, required this.store});
  final SalesStore store;

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _company = TextEditingController();
  final _ntn = TextEditingController();
  final _gst = TextEditingController();
  final _ftn = TextEditingController();
  final _cnic = TextEditingController();
  final _address = TextEditingController();
  final _employees = TextEditingController();
  final _shopSize = TextEditingController();
  final _branches = TextEditingController();
  final _revenue = TextEditingController();
  final _purchases = TextEditingController();
  final _inventory = TextEditingController();
  final _lookupEmail = TextEditingController();
  final _lookupPhone = TextEditingController();
  final _countryController = TextEditingController(text: 'Pakistan (PK)');
  final _dobController = TextEditingController();
  final _provinceField = TextEditingController();
  final _cityField = TextEditingController();
  final _mapController = MapController();
  Timer? _place_focus_timer;
  int _place_focus_gen = 0;
  double _map_zoom = 12;
  /// Provinces from OneID city records when available; else admin-region keys
  /// used only for map focus / registration (OneID has no provinces endpoint).
  List<String> get _provinceList {
    if (_api_provinces.isNotEmpty) return _api_provinces;
    return PakistanCitiesByProvince.provinces;
  }

  /// Cities always come from OneID geo `/admin/sp/geo/countries/:id/cities`.
  List<String> get _city_options {
    if (_province != null &&
        _api_cities_by_province.containsKey(_province) &&
        _api_cities_by_province[_province]!.isNotEmpty) {
      return _api_cities_by_province[_province]!;
    }
    return _api_city_names;
  }

  bool get _city_picker_enabled =>
      !_loading_cities && _city_options.isNotEmpty;

  List<String> _api_city_names = [];
  List<String> _api_provinces = [];
  Map<String, List<String>> _api_cities_by_province = {};
  bool _loading_cities = false;
  String? _pakistan_country_id;
  bool _lookup_busy = false;
  bool _has_local_conflict = false;
  bool _location_locked = false;
  String? _lookup_notice;
  String? _lookup_error;
  final _categories = const [
    'Electronics Retailer',
    'Electrical Equipment & Components Retailer',
    'Home Appliances Retailer',
    'Automotive & Auto Parts Retailer',
    'Glass, Mirror & Aluminum Products Retailer',
    'Furniture & Interior Retailer',
    'Industrial Equipment & Hardware Retailer',
    'Other / Custom',
  ];
  final List<String> _selectedCategories = [];
  final List<XFile> _photos = [];
  final ImagePicker _imagePicker = ImagePicker();
  String? _type;
  String? _province;
  String? _city;
  String? _gender;
  DateTime? _dateOfBirth;
  LatLng? _location;
  bool _startKyc = false;
  bool _busy = false;
  int _step = 0;
  Partner? _createdPartner;

  @override
  void dispose() {
    for (final controller in [
      _name,
      _email,
      _phone,
      _company,
      _ntn,
      _gst,
      _ftn,
      _cnic,
      _address,
      _employees,
      _shopSize,
      _branches,
      _revenue,
      _purchases,
      _inventory,
      _lookupEmail,
      _lookupPhone,
      _countryController,
      _dobController,
      _provinceField,
      _cityField,
    ]) {
      controller.dispose();
    }
    _place_focus_timer?.cancel();
    _mapController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(_step == 4 ? 'Partner saved' : 'Onboard partner'),
    ),
    body: SafeArea(child: _step == 4 ? _successView() : _wizardView()),
    bottomNavigationBar: _step == 4 ? null : _bottomActions(),
  );

  Widget _wizardView() => ListView(
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
    children: [
      const DemoNotice(),
      const SizedBox(height: 17),
      if (_step > 0) ...[
        _StepIndicator(step: _step),
        const SizedBox(height: 18),
      ],
      if (_step == 0) _typeStep(),
      if (_step == 1) _identityStep(),
      if (_step == 2) _locationStep(),
      if (_step == 3) _kycStep(),
    ],
  );

  Widget _typeStep() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Choose partner type',
        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 22),
      ),
      const SizedBox(height: 5),
      const Text(
        'Select the account you are registering.',
        style: TextStyle(color: mutedInk),
      ),
      const SizedBox(height: 20),
      for (final entry in const [
        ('Retailer', 'Resale partner', Icons.storefront_outlined, true),
        (
          'End User',
          'Walk-in customer or local record',
          Icons.person_outline_rounded,
          false,
        ),
        (
          'Corporate',
          'Business procurement account',
          Icons.apartment_rounded,
          true,
        ),
        (
          'Installer',
          'Field installer · CNIC local record',
          Icons.handyman_outlined,
          false,
        ),
      ])
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: _TypeCard(
            title: entry.$1,
            subtitle: entry.$2,
            icon: entry.$3,
            selected: _type == entry.$1,
            onTap: () {
              setState(() {
                _type = entry.$1;
                _city = null;
                _cityField.clear();
              });
              // Prefetch OneID geo cities for every partner type.
              _load_geo_cities_for_pakistan();
            },
          ),
        ),
      if (_type == 'Retailer' || _type == 'Corporate') ...[
        const SizedBox(height: 8),
        const _NoticeCard(
          icon: Icons.mail_outline_rounded,
          text:
              'No password field is shown. A secure temporary password is generated automatically and emailed with the OneID welcome credentials.',
        ),
      ],
      const SizedBox(height: 19),
      const SectionHeading('Look up an existing profile'),
      const SizedBox(height: 8),
      SurfaceCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppField(
              label: 'Lookup email',
              controller: _lookupEmail,
              keyboardType: TextInputType.emailAddress,
            ),
            AppField(
              label: 'Lookup phone',
              hint: '0300-1234567',
              controller: _lookupPhone,
              keyboardType: TextInputType.phone,
            ),
            OutlinedButton.icon(
              onPressed: _lookup_busy ? null : _search_oneid_lookup,
              icon: _lookup_busy
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: brandRed,
                      ),
                    )
                  : const Icon(Icons.manage_search_rounded),
              label: Text(_lookup_busy ? 'Searching…' : 'Search OneID'),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(46),
              ),
            ),
            if (_lookup_error != null) ...[
              const SizedBox(height: 10),
              Text(
                _lookup_error!,
                style: const TextStyle(color: brandRed, fontSize: 12),
              ),
            ],
            if (_lookup_notice != null) ...[
              const SizedBox(height: 10),
              Text(
                _lookup_notice!,
                style: TextStyle(
                  color: _has_local_conflict ? brandRed : mutedInk,
                  fontSize: 12,
                  fontWeight: _has_local_conflict
                      ? FontWeight.w600
                      : FontWeight.w500,
                ),
              ),
            ],
          ],
        ),
      ),
    ],
  );

  Widget _identityStep() => Form(
    key: _formKey,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Identification & OneID',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
        ),
        const SizedBox(height: 5),
        Text(
          'Step 1 of 3 · ${_type ?? 'Partner'} details',
          style: const TextStyle(color: mutedInk),
        ),
        const SizedBox(height: 18),
        SurfaceCard(
          padding: 13,
          child: const Row(
            children: [
              Icon(Icons.verified_user_outlined, color: brandRed),
              SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Assigned role',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
              ),
              Text('Partner', style: TextStyle(color: mutedInk)),
            ],
          ),
        ),
        const SizedBox(height: 16),
        AppField(
          label: 'Full name *',
          controller: _name,
          validator: (value) {
            final name = value?.trim() ?? '';
            if (name.length < 3 || name.length > 49) {
              return 'Use 3 to 49 characters';
            }
            return null;
          },
        ),
        AppField(
          label: 'Email address *',
          controller: _email,
          keyboardType: TextInputType.emailAddress,
          validator: (value) =>
              value == null || !RegExp(r'^[^@]+@[^@]+\.[^@]+$').hasMatch(value)
              ? 'Enter a valid email'
              : null,
        ),
        AppField(
          label: 'Country',
          controller: _countryController,
          readOnly: true,
        ),
        AppField(
          label: 'Mobile number *',
          hint: '0300-1234567',
          controller: _phone,
          keyboardType: TextInputType.phone,
          validator: (value) =>
              value == null || value.replaceAll(RegExp(r'\D'), '').length < 10
              ? 'Enter a valid mobile number'
              : null,
        ),
        AppField(
          label: 'Date of birth *',
          controller: _dobController,
          readOnly: true,
          onTap: _pickDob,
          suffix: const Icon(Icons.calendar_today_outlined, size: 18),
        ),
        DropdownButtonFormField<String>(
          initialValue: _gender,
          decoration: const InputDecoration(labelText: 'Gender *'),
          items: const [
            DropdownMenuItem(value: 'Male', child: Text('Male')),
            DropdownMenuItem(value: 'Female', child: Text('Female')),
          ],
          onChanged: (value) => setState(() => _gender = value),
          validator: (value) => value == null ? 'Select gender' : null,
        ),
        const SizedBox(height: 14),
        AppField(
          label: 'Company name *',
          controller: _company,
          validator: (value) => (value?.trim().isEmpty ?? true)
              ? 'Company name is required'
              : null,
        ),
        AppField(
          label: _type == 'Installer' ? 'CNIC number *' : 'NTN number *',
          controller: _type == 'Installer' ? _cnic : _ntn,
          validator: (value) =>
              (value?.trim().isEmpty ?? true) ? 'This field is required' : null,
        ),
        AppField(label: 'GST number', controller: _gst),
        AppField(label: 'FTN number', controller: _ftn),
        DropdownButtonFormField<String>(
          initialValue: 'Independent',
          decoration: const InputDecoration(labelText: 'Channel type'),
          items: const [
            DropdownMenuItem(value: 'Independent', child: Text('Independent')),
            DropdownMenuItem(value: 'Distributor', child: Text('Distributor')),
            DropdownMenuItem(value: 'Direct', child: Text('Direct')),
          ],
          onChanged: (_) {},
        ),
      ],
    ),
  );

  Widget _locationStep() {
    final filled = [
      _employees.text,
      _shopSize.text,
      _branches.text,
      _revenue.text,
      _purchases.text,
      _inventory.text,
    ].where((value) => value.trim().isNotEmpty).length;
    final center = _location ?? const LatLng(31.5204, 74.3587);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Business & location',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
        ),
        const SizedBox(height: 5),
        const Text(
          'Step 2 of 3 · Pin the business location',
          style: TextStyle(color: mutedInk),
        ),
        const SizedBox(height: 18),
        const _NoticeCard(
          icon: Icons.location_on_outlined,
          text:
              'Selecting province/city focuses the map (same as the sales portal). You can still drag the pin or use device location.',
        ),
        const SizedBox(height: 17),
        if (_location_locked)
          const Padding(
            padding: EdgeInsets.only(bottom: 12),
            child: _NoticeCard(
              icon: Icons.lock_outline_rounded,
              text:
                  'Country, province, and city are locked from the existing profile. You can still set the shop pin and street address.',
            ),
          ),
        AppField(
          label: 'Province *',
          controller: _provinceField,
          readOnly: true,
          hint: 'Select province',
          suffix: Icon(
            _location_locked ? Icons.lock_outline : Icons.arrow_drop_down,
          ),
          onTap: _location_locked ? null : _pick_province,
          validator: (value) =>
              (value == null || value.trim().isEmpty) ? 'Province is required' : null,
        ),
        if (_loading_cities)
          const Padding(
            padding: EdgeInsets.only(bottom: 8),
            child: LinearProgressIndicator(color: brandRed, minHeight: 2),
          ),
        AppField(
          label: 'City *',
          controller: _cityField,
          readOnly: true,
          hint: _location_locked
              ? 'Locked from existing profile'
              : (_loading_cities
                  ? 'Loading cities from OneID…'
                  : (_city_options.isEmpty
                      ? 'City list unavailable — retry'
                      : 'Tap to select city')),
          suffix: Icon(
            _location_locked ? Icons.lock_outline : Icons.arrow_drop_down,
          ),
          onTap: _location_locked
              ? null
              : (_city_picker_enabled
                  ? _pick_city
                  : (_loading_cities ? null : _load_geo_cities_for_pakistan)),
          validator: (value) =>
              (value == null || value.trim().isEmpty) ? 'City is required' : null,
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: Text(
            _api_city_names.isNotEmpty
                ? (_api_provinces.isNotEmpty
                    ? 'Province & city from OneID geo API'
                    : 'Cities from OneID geo API · province used for map focus')
                : (_loading_cities
                    ? 'Loading OneID geo cities…'
                    : 'Tap city field to retry OneID geo load'),
            style: const TextStyle(color: mutedInk, fontSize: 12),
          ),
        ),
        AppField(label: 'Live address *', controller: _address, maxLines: 2),
        SizedBox(
          height: 245,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: FlutterMap(
              mapController: _mapController,
              options: MapOptions(
                initialCenter: center,
                initialZoom: _map_zoom,
                onTap: (_, point) => setState(() => _location = point),
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'pk.chargex.sales',
                ),
                if (_location != null)
                  MarkerLayer(
                    markers: [
                      Marker(
                        point: _location!,
                        width: 42,
                        height: 48,
                        child: const Icon(
                          Icons.location_pin,
                          color: brandRed,
                          size: 42,
                        ),
                      ),
                    ],
                  ),
                RichAttributionWidget(
                  attributions: [
                    TextSourceAttribution(
                      'OpenStreetMap contributors',
                      onTap: () =>
                          _message('Map data © OpenStreetMap contributors'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: _busy ? null : _useCurrentLocation,
          icon: const Icon(Icons.my_location_rounded),
          label: Text(_busy ? 'Getting location…' : 'Use current location'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(46),
          ),
        ),
        if (_location != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              'Pinned: ${_location!.latitude.toStringAsFixed(6)}, ${_location!.longitude.toStringAsFixed(6)}',
              style: const TextStyle(color: mutedInk, fontSize: 11),
            ),
          ),
        const SizedBox(height: 22),
        const SectionHeading('Shop / office pictures'),
        const SizedBox(height: 4),
        Text(
          'Optional · ${_photos.length}/5 · JPEG, PNG, WebP or GIF · max 5 MB each',
          style: const TextStyle(color: mutedInk, fontSize: 11),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _photos.length >= 5
                    ? null
                    : () => _pickPhoto(ImageSource.camera),
                icon: const Icon(Icons.camera_alt_outlined),
                label: const Text('Take photo'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _photos.length >= 5 ? null : _pickGallery,
                icon: const Icon(Icons.photo_library_outlined),
                label: const Text('Gallery'),
              ),
            ),
          ],
        ),
        if (_photos.isNotEmpty)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final photo in _photos)
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Image.file(
                    File(photo.path),
                    width: 68,
                    height: 68,
                    fit: BoxFit.cover,
                  ),
                ),
            ],
          ),
        const SizedBox(height: 22),
        SectionHeading('Size classification · $filled/6'),
        const SizedBox(height: 3),
        Text(
          filled == 6
              ? 'All inputs filled'
              : 'Size preview incomplete, $filled/6 inputs filled',
          style: const TextStyle(color: mutedInk, fontSize: 11),
        ),
        const SizedBox(height: 12),
        _numberField('Employees', _employees),
        _numberField('Shop size (sq ft)', _shopSize),
        _numberField('Branches', _branches),
        _numberField('Monthly revenue (PKR)', _revenue),
        _numberField('Monthly purchase (PKR)', _purchases),
        _numberField('Inventory value (PKR)', _inventory),
        const SizedBox(height: 9),
        const SectionHeading('Business categories'),
        const Text(
          'Select all that apply. You can continue without a category.',
          style: TextStyle(color: mutedInk, fontSize: 11),
        ),
        const SizedBox(height: 9),
        Wrap(
          spacing: 7,
          runSpacing: 5,
          children: [
            for (final category in _categories)
              FilterChip(
                label: Text(category, style: const TextStyle(fontSize: 11)),
                selected: _selectedCategories.contains(category),
                onSelected: (selected) => setState(() {
                  if (selected) {
                    _selectedCategories.add(category);
                  } else {
                    _selectedCategories.remove(category);
                  }
                }),
              ),
          ],
        ),
      ],
    );
  }

  Widget _kycStep() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'KYC',
        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
      ),
      const SizedBox(height: 5),
      const Text(
        'Step 3 of 3 · You can complete this later',
        style: TextStyle(color: mutedInk),
      ),
      const SizedBox(height: 20),
      SurfaceCard(
        child: RadioGroup<bool>(
          groupValue: _startKyc,
          onChanged: (value) {
            if (value != null) setState(() => _startKyc = value);
          },
          child: Column(
            children: [
              RadioListTile<bool>(
                value: false,
                title: const Text(
                  'Complete KYC later',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: const Text(
                  'Register the partner without a KYC application.',
                ),
                contentPadding: EdgeInsets.zero,
              ),
              const Divider(height: 4),
              RadioListTile<bool>(
                value: true,
                title: const Text(
                  'Start KYC at registration',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: const Text(
                  'Create an application to complete in the KYC section.',
                ),
                contentPadding: EdgeInsets.zero,
              ),
            ],
          ),
        ),
      ),
      const SizedBox(height: 16),
      const _NoticeCard(
        icon: Icons.cloud_off_outlined,
        text: 'This preview saves a local draft only. It does not create an account in OneID or register the partner on the portal.',
      ),
    ],
  );

  Widget _bottomActions() => SafeArea(
    minimum: const EdgeInsets.fromLTRB(18, 8, 18, 12),
    child: Row(
      children: [
        if (_step > 0)
          Expanded(
            child: OutlinedButton(
              onPressed: _step == 1
                  ? () => setState(() => _step = 0)
                  : () => setState(() => _step--),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(50),
              ),
              child: const Text('Back'),
            ),
          ),
        if (_step > 0) const SizedBox(width: 10),
        Expanded(
          flex: 2,
          child: PrimaryButton(
            label: _step == 3 ? 'Save local preview' : 'Continue',
            icon: _step == 3
                ? Icons.check_rounded
                : Icons.arrow_forward_rounded,
            enabled: !_busy && (_step != 0 || _type != null),
            onPressed: _next,
          ),
        ),
      ],
    ),
  );

  Widget _successView() {
    final partner = _createdPartner!;
    return ListView(
      padding: const EdgeInsets.all(22),
      children: [
        const SizedBox(height: 30),
        const Center(
          child: CircleAvatar(
            radius: 38,
            backgroundColor: Color(0xFFE6F5ED),
            child: Icon(
              Icons.check_rounded,
              size: 42,
              color: Color(0xFF23865A),
            ),
          ),
        ),
        const SizedBox(height: 18),
        const Text(
          'Partner ready in demo',
          textAlign: TextAlign.center,
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 24),
        ),
        const SizedBox(height: 7),
        const Text(
          'No data was sent to OneID or the sales portal.',
          textAlign: TextAlign.center,
          style: TextStyle(color: mutedInk),
        ),
        const SizedBox(height: 24),
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _SuccessInfo(label: 'Partner ID', value: partner.id),
              _SuccessInfo(label: 'Name', value: partner.name),
              _SuccessInfo(label: 'Type', value: partner.type),
              _SuccessInfo(label: 'Email', value: partner.email),
              _SuccessInfo(label: 'Role', value: 'Partner'),
              _SuccessInfo(
                label: 'KYC',
                value: _startKyc
                    ? 'Application started (local)'
                    : 'Skipped · complete later',
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        PrimaryButton(
          label: 'Register another partner',
          icon: Icons.person_add_alt_1_rounded,
          onPressed: () => Navigator.pop(context),
        ),
        const SizedBox(height: 10),
        OutlinedButton(
          onPressed: () => Navigator.pop(context),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(50),
          ),
          child: const Text('Done'),
        ),
      ],
    );
  }

  Future<void> _next() async {
    if (_step == 0) {
      if (_has_local_conflict) {
        _message(
          'This email/phone already exists in your organization. Reuse the existing partner — do not register a duplicate.',
        );
        return;
      }
      setState(() => _step = 1);
      return;
    }
    if (_step == 1) {
      if (_dateOfBirth == null) {
        _message('Choose a date of birth to continue.');
        return;
      }
      if (_formKey.currentState?.validate() ?? false) {
        setState(() => _step = 2);
        if (_api_city_names.isEmpty && !_loading_cities) {
          _load_geo_cities_for_pakistan();
        }
      }
      return;
    }
    if (_step == 2) {
      if (_province == null || _city == null || _address.text.trim().isEmpty) {
        _message('Province, city and live address are required.');
        return;
      }
      final sizeInputs = [
        _employees,
        _shopSize,
        _branches,
        _revenue,
        _purchases,
        _inventory,
      ];
      if (sizeInputs.any((controller) {
        final value = controller.text.trim();
        final parsed = num.tryParse(value);
        return value.isNotEmpty && (parsed == null || parsed < 0);
      })) {
        _message(
          'Size classification values must be valid non-negative numbers.',
        );
        return;
      }
      if (_location == null) {
        _message('Drop a pin on the map or use your current location.');
        return;
      }
      setState(() => _step = 3);
      return;
    }
    if (_step == 3) {
      if (_busy) return;
      setState(() => _busy = true);
      try {
        await _register_partner();
      } finally {
        if (mounted) setState(() => _busy = false);
      }
    }
  }

  Future<void> _search_oneid_lookup() async {
    final email = _lookupEmail.text.trim().isNotEmpty
        ? _lookupEmail.text.trim()
        : _email.text.trim();
    final phone = _lookupPhone.text.trim().isNotEmpty
        ? _lookupPhone.text.trim()
        : _phone.text.trim();
    if (email.isEmpty && phone.isEmpty) {
      setState(() {
        _lookup_error = 'Enter an email or phone number to search OneID.';
        _lookup_notice = null;
      });
      return;
    }
    setState(() {
      _lookup_busy = true;
      _lookup_error = null;
      _lookup_notice = null;
      _has_local_conflict = false;
    });
    try {
      final data = await widget.store.api.lookup_oneid(
        email: email.isEmpty ? null : email,
        phone: phone.isEmpty ? null : phone,
        country_code: 'PK',
        partner_type: 'RETAILER',
      );
      if (!mounted) return;
      final matches = ((data['matches'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      final hasConflict = data['has_local_conflict'] == true;
      if (matches.isEmpty) {
        setState(() {
          _lookup_busy = false;
          _has_local_conflict = false;
          _location_locked = false;
          _lookup_notice =
              'No existing profile found for this email or phone. You can register a new partner.';
        });
        return;
      }
      final match = matches.first;
      _apply_lookup_match(match);
      final locked = _should_lock_location(match);
      setState(() {
        _lookup_busy = false;
        _has_local_conflict = hasConflict;
        _location_locked = locked;
        if (hasConflict || match['already_in_tenant'] == true || locked) {
          _lookup_notice =
              'Existing profile found in your organization — reusing record; do not create a duplicate.';
        } else {
          _lookup_notice =
              '${matches.length} match${matches.length == 1 ? '' : 'es'} found — profile fields updated from OneID.';
        }
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _lookup_busy = false;
        _lookup_notice = null;
        _lookup_error = error.message;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _lookup_busy = false;
        _lookup_notice = null;
        _lookup_error = '$error';
      });
    }
  }

  bool _should_lock_location(Map<String, dynamic> match) {
    final fill = match['autofill'] is Map
        ? Map<String, dynamic>.from(match['autofill'] as Map)
        : const <String, dynamic>{};
    if (fill['location_locked'] == true || match['location_locked'] == true) {
      return true;
    }
    final city = '${fill['city'] ?? match['city'] ?? ''}'.trim();
    if (match['already_in_tenant'] == true && city.isNotEmpty) return true;
    return false;
  }

  void _apply_lookup_match(Map<String, dynamic> match) {
    final fill = match['autofill'] is Map
        ? Map<String, dynamic>.from(match['autofill'] as Map)
        : <String, dynamic>{};

    String pick(String key, [String fallbackKey = '']) {
      final fromFill = '${fill[key] ?? ''}'.trim();
      if (fromFill.isNotEmpty) return fromFill;
      if (fallbackKey.isNotEmpty) {
        final fromMatch = '${match[fallbackKey] ?? ''}'.trim();
        if (fromMatch.isNotEmpty) return fromMatch;
      }
      final fromMatchSame = '${match[key] ?? ''}'.trim();
      return fromMatchSame;
    }

    final fullname = pick('fullname');
    final email = pick('email');
    final phone = _normalize_phone_for_form(pick('phone'));
    final dobRaw = _normalize_dob_for_form(pick('dob'));
    final genderRaw = pick('gender').toLowerCase();
    final company = pick('company_name');
    final province = pick('province', 'region');
    final city = pick('city');
    final address = pick('address');
    final ntn = pick('ntn_number');
    final gst = pick('gst_number');
    final ftn = pick('ftn_number');

    if (fullname.isNotEmpty) _name.text = fullname;
    if (email.isNotEmpty) {
      _email.text = email;
      _lookupEmail.text = email;
    }
    if (phone.isNotEmpty) {
      _phone.text = phone;
      _lookupPhone.text = phone;
    }
    if (company.isNotEmpty) _company.text = company;
    if (ntn.isNotEmpty) _ntn.text = ntn;
    if (gst.isNotEmpty) _gst.text = gst;
    if (ftn.isNotEmpty) _ftn.text = ftn;
    if (address.isNotEmpty) _address.text = address;

    DateTime? dob;
    if (dobRaw.isNotEmpty) {
      dob = DateTime.tryParse(dobRaw);
      if (dob != null) {
        _dobController.text = dobRaw;
      }
    }

    String? gender;
    if (genderRaw == 'male' || genderRaw == 'm') {
      gender = 'Male';
    } else if (genderRaw == 'female' || genderRaw == 'f') {
      gender = 'Female';
    }

    LatLng? pin;
    final pinRaw = fill['location_pin'] ?? match['location_pin'];
    if (pinRaw is Map) {
      final lat = double.tryParse('${pinRaw['lat']}');
      final lng = double.tryParse('${pinRaw['lng']}');
      if (lat != null && lng != null) {
        pin = LatLng(lat, lng);
      }
    }

    setState(() {
      if (dob != null) _dateOfBirth = dob;
      if (gender != null) _gender = gender;
      if (province.isNotEmpty) {
        _province = province;
        _provinceField.text = province;
      }
      if (city.isNotEmpty) {
        _city = city;
        _cityField.text = city;
      }
      if (pin != null) {
        _location = pin;
        _map_zoom = PakistanCitiesByProvince.city_zoom;
      }
    });

    if (province.isNotEmpty || city.isNotEmpty || pin != null) {
      // Ignore errors if map controller is not mounted yet (still on type step).
      try {
        _focus_map_on_place();
      } catch (_) {}
    }
  }

  String _normalize_phone_for_form(String phone) {
    final raw = phone.trim();
    if (raw.isEmpty) return '';
    final digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.startsWith('92') && digits.length >= 12) {
      return '0${digits.substring(2)}';
    }
    return raw;
  }

  String _normalize_dob_for_form(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return '';
    if (RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(trimmed)) return trimmed;
    if (RegExp(r'^\d{4}-\d{2}-\d{2}T').hasMatch(trimmed)) {
      final parsed = DateTime.tryParse(trimmed);
      if (parsed != null) {
        final local = parsed.toLocal();
        return '${local.year.toString().padLeft(4, '0')}-'
            '${local.month.toString().padLeft(2, '0')}-'
            '${local.day.toString().padLeft(2, '0')}';
      }
    }
    final spaceDate = RegExp(r'^(\d{4}-\d{2}-\d{2})\s').firstMatch(trimmed);
    if (spaceDate != null) return spaceDate.group(1)!;
    return trimmed;
  }

  Future<void> _register_partner() async {
    if (_has_local_conflict) {
      _message(
        'A partner with this email or phone already exists in your organization.',
      );
      return;
    }
    final customer_type = _type!.toUpperCase().replaceAll(' ', '_');
    // Match sales portal: Installer does not start KYC on register.
    final create_kyc =
        customer_type == 'INSTALLER' ? false : _startKyc;
    final payload = <String, dynamic>{
      'partner_type': 'RETAILER',
      'customer_type': customer_type,
      'fullname': _name.text.trim(),
      'email': _email.text.trim(),
      // Backend Joi requires `phone` (not `mobile_no`).
      'phone': _normalizedPhone(),
      'country_code': 'PK',
      'dob': _dobController.text.trim(),
      'gender': (_gender ?? 'male').toLowerCase(),
      'company_name': _company.text.trim(),
      'ntn_number': _type == 'Installer' ? null : _ntn.text.trim(),
      'cnic_number': _type == 'Installer' ? _cnic.text.trim() : null,
      'gst_number': _gst.text.trim().isEmpty ? null : _gst.text.trim(),
      'ftn_number': _ftn.text.trim().isEmpty ? null : _ftn.text.trim(),
      'country': 'Pakistan',
      'province': _province,
      'city': _city,
      'address': _address.text.trim(),
      // Only send pin when both coords exist (Joi requires lat+lng numbers).
      if (_location != null)
        'location_pin': {
          'lat': _location!.latitude,
          'lng': _location!.longitude,
        },
      // Backend field is `create_kyc` (not `start_kyc`).
      'create_kyc': create_kyc,
      // Retailer/Corporate: auto password like sales portal web (not shown in UI).
      if (customer_type_requires_password(customer_type))
        'password': generate_registration_password(),
      if (_employees.text.trim().isNotEmpty ||
          _shopSize.text.trim().isNotEmpty ||
          _branches.text.trim().isNotEmpty ||
          _revenue.text.trim().isNotEmpty ||
          _purchases.text.trim().isNotEmpty ||
          _inventory.text.trim().isNotEmpty)
        'classification_inputs': {
          'employees': num.tryParse(_employees.text.trim()),
          'shop_size_sqft': num.tryParse(_shopSize.text.trim()),
          'branches': num.tryParse(_branches.text.trim()),
          'monthly_revenue_pkr': num.tryParse(_revenue.text.trim()),
          'monthly_purchase_pkr': num.tryParse(_purchases.text.trim()),
          'inventory_value_pkr': num.tryParse(_inventory.text.trim()),
        },
      if (_selectedCategories.isNotEmpty) 'category_tags': _selectedCategories.toList(),
    }..removeWhere((key, value) => value == null);

    try {
      final created = await widget.store.register_partner(payload);
      final partner = Partner(
        id: '${created['_id'] ?? created['partner_id'] ?? 'NEW'}',
        name:
            '${created['company_name'] ?? created['full_name'] ?? _name.text.trim()}',
        type: _type!,
        phone: _normalizedPhone(),
        email: _email.text.trim(),
        city: _city!,
        status: 'Onboarding',
        kycState: _startKyc ? 'Application' : 'Not started',
        company: _company.text.trim(),
        ntn: _type == 'Installer' ? _cnic.text.trim() : _ntn.text.trim(),
        address: _address.text.trim(),
        latitude: _location?.latitude,
        longitude: _location?.longitude,
        raw: created,
      );
      setState(() {
        _createdPartner = partner;
        _step = 4;
      });
    } on ApiException catch (error) {
      _message(error.message);
    } catch (error) {
      _message('$error');
    }
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final selected = await showDatePicker(
      context: context,
      initialDate: _dateOfBirth ?? DateTime(now.year - 25),
      firstDate: DateTime(1900),
      lastDate: now,
    );
    if (selected != null) {
      setState(() {
        _dateOfBirth = selected;
        _dobController.text =
            '${selected.year.toString().padLeft(4, '0')}-${selected.month.toString().padLeft(2, '0')}-${selected.day.toString().padLeft(2, '0')}';
      });
    }
  }

  String _normalizedPhone() {
    final digits = _phone.text.replaceAll(RegExp(r'\D'), '');
    if (digits.startsWith('0')) return '+92${digits.substring(1)}';
    if (digits.startsWith('92')) return '+$digits';
    return '+92$digits';
  }

  Future<void> _pick_province() async {
    final selected = await _pick_string_option(
      title: 'Select province',
      options: _provinceList,
      selected: _province,
    );
    if (selected == null || !mounted) return;
    setState(() {
      _province = selected;
      _provinceField.text = selected;
      // Clear city when province filter changes (API cities grouped by province).
      if (_city != null &&
          _api_cities_by_province.containsKey(selected) &&
          !(_api_cities_by_province[selected] ?? const []).contains(_city)) {
        _city = null;
        _cityField.clear();
      }
    });
    // Same as web: province change immediately re-centers the map + pin.
    await _focus_map_on_place();
  }

  Future<void> _pick_city() async {
    if (_api_city_names.isEmpty && !_loading_cities) {
      await _load_geo_cities_for_pakistan();
    }
    final options = _city_options;
    if (options.isEmpty) {
      _message(
        _loading_cities
            ? 'City list is still loading from OneID. Try again in a moment.'
            : 'Could not load cities from OneID geo API. Tap city to retry.',
      );
      return;
    }
    final selected = await _pick_string_option(
      title: 'Select city',
      options: options,
      selected: _city,
      searchable: true,
    );
    if (selected == null || !mounted) return;
    setState(() {
      _city = selected;
      _cityField.text = selected;
    });
    // Same as web: city change zooms map onto that city and drops the pin.
    await _focus_map_on_place();
  }

  /// Mirrors sales portal place-focus: local coords first, then Nominatim refine.
  Future<void> _focus_map_on_place() async {
    final local = PakistanCitiesByProvince.map_view_for_place(_province, _city);
    if (local != null) {
      _apply_map_view(local);
    }

    _place_focus_timer?.cancel();
    final gen = ++_place_focus_gen;
    _place_focus_timer = Timer(const Duration(milliseconds: 280), () async {
      final refined = await PakistanCitiesByProvince.geocode_place(
        _province,
        _city,
      );
      if (!mounted || gen != _place_focus_gen || refined == null) return;
      _apply_map_view(refined);
    });
  }

  void _apply_map_view(PlaceMapView view) {
    final point = LatLng(view.lat, view.lng);
    setState(() {
      _location = point;
      _map_zoom = view.zoom;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      try {
        _mapController.move(point, view.zoom);
      } catch (_) {
        // Map may not be mounted yet (e.g. still on identity step).
      }
    });
  }

  Future<String?> _pick_string_option({
    required String title,
    required List<String> options,
    String? selected,
    bool searchable = false,
  }) async {
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) {
        var query = '';
        final height = MediaQuery.of(context).size.height * (searchable ? 0.72 : 0.55);
        return StatefulBuilder(
          builder: (context, setSheetState) {
            final filtered = query.trim().isEmpty
                ? options
                : options
                    .where(
                      (o) => o.toLowerCase().contains(query.trim().toLowerCase()),
                    )
                    .toList();
            return SizedBox(
              height: height,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
                    child: Text(
                      title,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 18,
                      ),
                    ),
                  ),
                  if (searchable)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                      child: TextField(
                        autofocus: true,
                        decoration: const InputDecoration(
                          hintText: 'Search…',
                          prefixIcon: Icon(Icons.search),
                          isDense: true,
                        ),
                        onChanged: (value) =>
                            setSheetState(() => query = value),
                      ),
                    ),
                  Expanded(
                    child: ListView.separated(
                      itemCount: filtered.length,
                      separatorBuilder: (_, _) => const Divider(height: 1),
                      itemBuilder: (context, index) {
                        final value = filtered[index];
                        final isSelected = value == selected;
                        return ListTile(
                          title: Text(
                            value,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          trailing: isSelected
                              ? const Icon(Icons.check_circle, color: brandRed)
                              : null,
                          onTap: () => Navigator.pop(context, value),
                        );
                      },
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  /// OneID geo cities for Pakistan — used for every partner type.
  Future<void> _load_geo_cities_for_pakistan() async {
    if (_loading_cities) return;
    setState(() => _loading_cities = true);
    try {
      String country_id = _pakistan_country_id ?? '';
      if (country_id.isEmpty) {
        final countries = await widget.store.api.fetch_geo_countries();
        Map<String, dynamic>? pakistan;
        for (final c in countries) {
          final iso = '${c['iso_code'] ?? c['iso'] ?? ''}'.toUpperCase();
          final name = '${c['country_name'] ?? c['name'] ?? ''}'.toLowerCase();
          // Web matches form.country_code === 'PK' against iso_code.
          if (iso == 'PK' || name.contains('pakistan')) {
            pakistan = c;
            break;
          }
        }
        country_id = '${pakistan?['country_id'] ?? pakistan?['id'] ?? ''}';
        _pakistan_country_id = country_id.isEmpty ? null : country_id;
      }
      if (country_id.isEmpty) {
        if (mounted) {
          setState(() {
            _api_city_names = [];
            _api_provinces = [];
            _api_cities_by_province = {};
          });
        }
        return;
      }
      final cities = await widget.store.api.fetch_geo_cities(country_id);
      final names = <String>{};
      final byProvince = <String, Set<String>>{};
      for (final c in cities) {
        final cityName = '${c['city_name'] ?? c['name'] ?? ''}'.trim();
        if (cityName.isEmpty) continue;
        names.add(cityName);
        final province = '${c['province'] ?? c['state'] ?? c['region'] ?? ''}'
            .trim();
        if (province.isNotEmpty) {
          byProvince.putIfAbsent(province, () => <String>{}).add(cityName);
        }
      }
      final sortedNames = names.toList()
        ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()));
      final sortedProvinces = byProvince.keys.toList()
        ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()));
      final mapped = <String, List<String>>{
        for (final entry in byProvince.entries)
          entry.key: (entry.value.toList()
            ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()))),
      };
      if (!mounted) return;
      setState(() {
        _api_city_names = sortedNames;
        _api_provinces = sortedProvinces;
        _api_cities_by_province = mapped;
        if (_city != null && !sortedNames.contains(_city)) {
          _city = null;
          _cityField.clear();
        }
        if (_province != null &&
            sortedProvinces.isNotEmpty &&
            !sortedProvinces.contains(_province) &&
            !PakistanCitiesByProvince.provinces.contains(_province)) {
          _province = null;
          _provinceField.clear();
        }
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _api_city_names = [];
          _api_provinces = [];
          _api_cities_by_province = {};
        });
      }
    } finally {
      if (mounted) setState(() => _loading_cities = false);
    }
  }

  Future<void> _useCurrentLocation() async {
    setState(() => _busy = true);
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        _message('Turn on device location services and try again.');
        return;
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied) {
        _message(
          'Location permission was denied. Allow it to pin the business location.',
        );
        return;
      }
      if (permission == LocationPermission.deniedForever) {
        _message(
          'Location permission is disabled for this app. Enable it in system settings.',
        );
        return;
      }
      final position = await Geolocator.getCurrentPosition();
      if (!mounted) return;
      _apply_map_view(
        PlaceMapView(
          lat: position.latitude,
          lng: position.longitude,
          zoom: PakistanCitiesByProvince.city_zoom,
        ),
      );
    } catch (error) {
      _message('Could not get device location: $error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickPhoto(ImageSource source) async {
    try {
      if (source == ImageSource.gallery) {
        await _pickGallery();
        return;
      }
      final photo = await _imagePicker.pickImage(
        source: source,
        imageQuality: 85,
        maxWidth: 1800,
      );
      if (photo == null) return;
      await _addPhoto(photo);
    } catch (error) {
      _message('Could not select photo: $error');
    }
  }

  Future<void> _pickGallery() async {
    try {
      final photos = await _imagePicker.pickMultiImage(
        imageQuality: 85,
        maxWidth: 1800,
        limit: 5 - _photos.length,
      );
      for (final photo in photos) {
        await _addPhoto(photo);
      }
    } catch (error) {
      _message('Could not open photo gallery: $error');
    }
  }

  Future<void> _addPhoto(XFile photo) async {
    if (_photos.length >= 5) return;
    if (await photo.length() > 5 * 1024 * 1024) {
      _message('${photo.name} is larger than 5 MB and was not added.');
      return;
    }
    if (!mounted) return;
    setState(() => _photos.add(photo));
  }

  Widget _numberField(String label, TextEditingController controller) =>
      AppField(
        label: label,
        controller: controller,
        keyboardType: TextInputType.number,
        validator: (value) {
          if (value != null &&
              value.isNotEmpty &&
              num.tryParse(value) == null) {
            return 'Enter a valid number';
          }
          return null;
        },
      );

  void _message(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }
}

class _TypeCard extends StatelessWidget {
  const _TypeCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.selected,
    required this.onTap,
  });
  final String title;
  final String subtitle;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(16),
    child: Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: selected
            ? brandRed.withValues(alpha: .06)
            : Theme.of(context).cardColor,
        border: Border.all(
          color: selected ? brandRed : Theme.of(context).dividerColor,
          width: selected ? 1.5 : 1,
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Icon(icon, color: selected ? brandRed : mutedInk),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
                Text(
                  subtitle,
                  style: const TextStyle(color: mutedInk, fontSize: 11),
                ),
              ],
            ),
          ),
          if (selected) const Icon(Icons.check_circle_rounded, color: brandRed),
        ],
      ),
    ),
  );
}

class _StepIndicator extends StatelessWidget {
  const _StepIndicator({required this.step});
  final int step;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      for (var index = 1; index <= 3; index++) ...[
        Expanded(
          child: Container(
            height: 5,
            decoration: BoxDecoration(
              color: index <= step ? brandRed : const Color(0xFFE1E4E9),
              borderRadius: BorderRadius.circular(8),
            ),
          ),
        ),
        if (index < 3) const SizedBox(width: 7),
      ],
    ],
  );
}

class _NoticeCard extends StatelessWidget {
  const _NoticeCard({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(13),
    decoration: BoxDecoration(
      color: const Color(0xFFFFF6E5),
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: const Color(0xFFF4DDA8)),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 19, color: const Color(0xFF956300)),
        const SizedBox(width: 9),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(
              color: Color(0xFF775300),
              fontSize: 12,
              height: 1.45,
            ),
          ),
        ),
      ],
    ),
  );
}

class _SuccessInfo extends StatelessWidget {
  const _SuccessInfo({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 7),
    child: Row(
      children: [
        SizedBox(
          width: 90,
          child: Text(
            label,
            style: const TextStyle(color: mutedInk, fontSize: 12),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
          ),
        ),
      ],
    ),
  );
}

class KycFormScreen extends StatefulWidget {
  const KycFormScreen({super.key, required this.store, required this.partner});
  final SalesStore store;
  final Partner partner;

  @override
  State<KycFormScreen> createState() => _KycFormScreenState();
}

class _KycFormScreenState extends State<KycFormScreen> {
  final _cnic = TextEditingController();
  final _ntn = TextEditingController();
  final _strn = TextEditingController();
  final _business = TextEditingController();
  final _city = TextEditingController();
  final _territory = TextEditingController();
  final _bank = TextEditingController();
  final _account = TextEditingController();
  final _iban = TextEditingController();
  final _imagePicker = ImagePicker();
  final Map<String, String> _documents = {};
  final List<String> _documentTypes = const [
    'CNIC / National ID',
    'Trade License',
    'Shop / Business Photo',
  ];
  String _documentType = 'CNIC / National ID';
  String? _pendingDocumentName;
  int _step = 0;

  @override
  void dispose() {
    for (final controller in [
      _cnic,
      _ntn,
      _strn,
      _business,
      _city,
      _territory,
      _bank,
      _account,
      _iban,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('KYC application')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const DemoNotice(),
        const SizedBox(height: 16),
        SurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                widget.partner.name,
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 17,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                '${widget.partner.type} · ${widget.partner.email}',
                style: const TextStyle(color: mutedInk, fontSize: 12),
              ),
              const SizedBox(height: 9),
              StatusPill(widget.partner.kycState),
            ],
          ),
        ),
        const SizedBox(height: 17),
        _StepIndicator(step: _step + 1),
        const SizedBox(height: 18),
        if (_step == 0) _identityFields(),
        if (_step == 1) _bankingFields(),
        if (_step == 2) _documentFields(),
      ],
    ),
    bottomNavigationBar: SafeArea(
      minimum: const EdgeInsets.fromLTRB(18, 8, 18, 12),
      child: Row(
        children: [
          if (_step > 0)
            Expanded(
              child: OutlinedButton(
                onPressed: () => setState(() => _step--),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(50),
                ),
                child: const Text('Back'),
              ),
            ),
          if (_step > 0) const SizedBox(width: 10),
          Expanded(
            flex: 2,
            child: PrimaryButton(
              label: _step == 2 ? 'Save KYC form' : 'Continue',
              onPressed: _continue,
              icon: _step == 2
                  ? Icons.save_outlined
                  : Icons.arrow_forward_rounded,
            ),
          ),
        ],
      ),
    ),
  );

  Widget _identityFields() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Identity & tax',
        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
      ),
      const SizedBox(height: 16),
      AppField(
        label: 'CNIC number *',
        controller: _cnic,
        hint: '00000-0000000-0',
      ),
      AppField(label: 'NTN number', controller: _ntn),
      AppField(label: 'FBR STRN', controller: _strn),
      AppField(
        label: 'Registered business name *',
        controller: _business,
        hint: widget.partner.company,
      ),
      AppField(label: 'City *', controller: _city, hint: widget.partner.city),
      AppField(label: 'Territory / region', controller: _territory),
    ],
  );

  Widget _bankingFields() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Banking details',
        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
      ),
      const SizedBox(height: 16),
      AppField(label: 'Bank name *', controller: _bank),
      AppField(
        label: 'Bank account number',
        controller: _account,
        keyboardType: TextInputType.number,
      ),
      AppField(label: 'IBAN *', controller: _iban),
    ],
  );

  Widget _documentFields() => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Supporting documents',
        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
      ),
      const SizedBox(height: 7),
      const Text(
        'Use clear, readable files without blur or glare. The name and number must match the application.',
        style: TextStyle(color: mutedInk, height: 1.45, fontSize: 12),
      ),
      const SizedBox(height: 17),
      SurfaceCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            DropdownButtonFormField<String>(
              initialValue: _documentType,
              decoration: const InputDecoration(labelText: 'Document type *'),
              items: _documentTypes
                  .map(
                    (type) => DropdownMenuItem(value: type, child: Text(type)),
                  )
                  .toList(),
              onChanged: (value) => setState(() => _documentType = value!),
            ),
            const SizedBox(height: 8),
            Text(
              _documentType == 'CNIC / National ID'
                  ? 'Readable front/back image or PDF. Name and CNIC number must match.'
                  : 'Upload a clear image or PDF document. Maximum 25 MB.',
              style: const TextStyle(color: mutedInk, fontSize: 11),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _captureDocument,
                    icon: const Icon(Icons.document_scanner_outlined),
                    label: const Text('Camera scan'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton.tonalIcon(
                    onPressed: _pickDocument,
                    icon: const Icon(Icons.attach_file_rounded),
                    label: const Text('Choose file'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: _pendingDocumentName == null
                    ? null
                    : () {
                        setState(() {
                          _documents[_documentType] = _pendingDocumentName!;
                          _pendingDocumentName = null;
                        });
                        _message('Document attached to this local preview.');
                      },
                child: const Text('Attach document'),
              ),
            ),
            if (_pendingDocumentName != null) ...[
              const SizedBox(height: 8),
              Text(
                'Selected: $_pendingDocumentName',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: mutedInk, fontSize: 11),
              ),
            ],
          ],
        ),
      ),
      const SizedBox(height: 16),
      const SectionHeading('Documents'),
      const SizedBox(height: 7),
      if (_documents.isEmpty)
        const _NoticeCard(
          icon: Icons.upload_file_outlined,
          text: 'No documents attached yet. Choose a type and select a file to add one.',
        )
      else
        for (final entry in _documents.entries)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.description_outlined, color: brandRed),
            title: Text(
              entry.key,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: Text(
              entry.value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            trailing: IconButton(
              onPressed: () => setState(() => _documents.remove(entry.key)),
              icon: const Icon(Icons.close_rounded),
            ),
          ),
      const SizedBox(height: 12),
      const _NoticeCard(
        icon: Icons.cloud_off_outlined,
        text: 'Files are not uploaded to Elephant Storage in this demo. Portal upload API integration is required.',
      ),
    ],
  );

  void _continue() {
    if (_step == 0) {
      if (_cnic.text.trim().isEmpty ||
          _business.text.trim().isEmpty ||
          _city.text.trim().isEmpty) {
        _message('Complete the required identity and tax fields.');
        return;
      }
    }
    if (_step == 1 &&
        (_bank.text.trim().isEmpty || _iban.text.trim().isEmpty)) {
      _message('Bank name and IBAN are required.');
      return;
    }
    if (_step < 2) {
      setState(() => _step++);
      return;
    }
    if (widget.partner.kycState == 'Not started') {
      widget.store.updatePartnerKyc(widget.partner, 'Application');
    }
    _message('KYC form saved locally. No portal record was changed.');
    Navigator.pop(context);
  }

  Future<void> _pickDocument() async {
    try {
      final file = await FilePicker.pickFile(
        type: FileType.custom,
        allowedExtensions: const ['jpg', 'jpeg', 'png', 'pdf', 'doc', 'docx'],
      );
      if (file == null) return;
      final size = await file.length();
      if (size == null) {
        _message('Could not determine the selected document size.');
        return;
      }
      if (size > 25 * 1024 * 1024) {
        _message('Files must be 25 MB or smaller.');
        return;
      }
      setState(() => _pendingDocumentName = file.name);
    } catch (error) {
      _message('Could not select document: $error');
    }
  }

  Future<void> _captureDocument() async {
    try {
      final image = await _imagePicker.pickImage(
        source: ImageSource.camera,
        imageQuality: 90,
      );
      if (image == null) return;
      if (await image.length() > 25 * 1024 * 1024) {
        _message('Files must be 25 MB or smaller.');
        return;
      }
      if (mounted) setState(() => _pendingDocumentName = image.name);
    } catch (error) {
      _message('Could not capture document: $error');
    }
  }

  void _message(String text) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }
}
