import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

import '../../constants/partner_onboarding.dart';
import '../../data/pakistan_cities_by_province.dart';
import '../../models/api_response.dart';
import '../../models/partner.dart';
import '../../utils/registration_password.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import '../partners/partner_detail_screen.dart';
import 'onboarding_shared_widgets.dart';

enum _OnboardPhase { type, lookup, form, success }

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key, required this.store});
  final SalesStore store;

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _formKey = GlobalKey<FormState>();

  // Lookup
  final _lookupEmail = TextEditingController();
  final _lookupPhone = TextEditingController();

  // OneID / identity
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _countryController = TextEditingController(text: 'Pakistan (PK)');
  final _dobController = TextEditingController();
  final _cnic = TextEditingController();

  // Business
  final _company = TextEditingController();
  final _ntn = TextEditingController();
  final _gst = TextEditingController();
  final _ftn = TextEditingController();
  final _yearEstablished = TextEditingController();
  final _yearsInDistribution = TextEditingController();
  final _businessWhatsapp = TextEditingController();
  final _creditLimit = TextEditingController();
  final _employees = TextEditingController();
  final _branches = TextEditingController();
  final _revenue = TextEditingController();
  final _purchases = TextEditingController();
  final _inventory = TextEditingController();

  // Installer / End User location (top-level)
  final _address = TextEditingController();
  final _provinceField = TextEditingController();
  final _cityField = TextEditingController();

  final _mapController = MapController();
  final ImagePicker _imagePicker = ImagePicker();
  Timer? _place_focus_timer;
  Timer? _lookup_advance_timer;
  int _place_focus_gen = 0;
  double _map_zoom = 12;

  _OnboardPhase _phase = _OnboardPhase.type;
  int _formStep = 0;
  String? _type;
  String? _gender;
  DateTime? _dateOfBirth;
  LatLng? _location;
  bool _startKyc = false;
  bool _busy = false;
  bool _catalogs_busy = false;
  bool _lookup_busy = false;
  bool _oneIdProfileLocked = false;
  bool _location_locked = false;
  String? _lookup_toast;
  String? _lookup_error;
  String? _lookup_scenario;
  String? _phone_otp_token;
  String? _phone_otp_phone_key;
  Partner? _createdPartner;
  Map<String, dynamic>? _sameTypeConflictPartner;
  bool _addShopMode = false;
  String? _addShopRetailerId;
  String? _addShopRetailerLabel;
  final _businessCategorySummary = TextEditingController();

  String _taxRegistrationType = 'NOT_REGISTERED';
  String? _businessType;
  String? _retailerScale;
  String? _paymentTerms;
  final List<String> _productCategories = [];
  final List<String> _businessCategories = [];

  List<({String key, String label})> _businessTypeOpts = businessTypesFallback;
  List<({String key, String label})> _retailerScaleOpts = retailerScalesFallback;
  List<({String key, String label})> _shopFormatOpts = shopFormatsFallback;
  List<({String key, String label})> _productCategoryOpts =
      productCategoriesFallback;
  List<({String key, String label})> _businessCategoryOpts =
      businessCategoriesFallback;
  List<({String key, String label})> _paymentTermsOpts = paymentTermsFallback;

  List<_ShopDraft> _shops = [_ShopDraft()];
  int _activeShop = 0;
  List<_CoverageDraft> _coverages = [_CoverageDraft()];
  int _activeCoverage = 0;
  List<_WarehouseDraft> _warehouses = [_WarehouseDraft()];
  int _activeWarehouse = 0;

  List<String> _api_city_names = [];
  List<String> _api_provinces = [];
  Map<String, List<String>> _api_cities_by_province = {};
  bool _loading_cities = false;
  String? _pakistan_country_id;

  List<String> get _provinceList {
    if (_api_provinces.isNotEmpty) return _api_provinces;
    return PakistanCitiesByProvince.provinces;
  }

  List<String> get _city_options {
    if (_province != null &&
        _api_cities_by_province.containsKey(_province) &&
        _api_cities_by_province[_province]!.isNotEmpty) {
      return _api_cities_by_province[_province]!;
    }
    return _api_city_names;
  }

  bool get _city_picker_enabled => !_loading_cities && _city_options.isNotEmpty;

  String? _province;
  String? _city;

  bool get _isEndUser => _type == 'End User';
  bool get _isInstaller => _type == 'Installer';
  bool get _isDistributor => _type == 'Distributor';
  bool get _isCorporate => _type == 'Corporate';
  bool get _isRetailer => _type == 'Retailer';
  bool get _usesOneId => !_isEndUser;
  bool get _isLocalOnlyLookup => _isEndUser;
  bool get _hasShopsStep => _isRetailer || _isCorporate;

  /// Web type-picker / eyebrow labels (API keys stay Retailer / End User).
  String get _typeDisplayLabel {
    if (_isRetailer) return 'I Retailer';
    if (_isEndUser) return 'End User / Walk-in Customer';
    return _type ?? 'Partner';
  }

  /// Grant-role pill on OneID details (Corporate still grants RETAILER).
  String get _grantRoleBadge {
    if (_isCorporate) return 'RETAILER';
    if (_isDistributor) return 'DISTRIBUTOR';
    if (_isInstaller) return 'INSTALLER';
    if (_isRetailer) return 'RETAILER';
    return (_type ?? 'PARTNER').toUpperCase().replaceAll(' ', '_');
  }

  String get _oneIdSectionTitle {
    if (_isDistributor) return 'Identity';
    if (_usesOneId) return 'Primary Person / OneID Details';
    return 'Identification';
  }

  String? get _oneIdLockBanner {
    if (!_oneIdProfileLocked) return null;
    if (_isDistributor) {
      return 'Pulled from the verified OneID profile. Edit it in OneID, not here. Continue to complete the distributor business profile and warehouses.';
    }
    if (_isCorporate) {
      return 'OneID profile found — person details are locked from OneID. Continue to complete the corporate business profile and offices.';
    }
    if (_isInstaller) {
      return 'OneID profile found — person details are locked from OneID. Continue to CNIC identity and work location.';
    }
    if (_isRetailer) {
      return 'OneID profile found — person details are locked from OneID. Continue to add shop information for this retailer.';
    }
    return 'Pulled from the verified OneID profile. Edit it in OneID, not here.';
  }

  String get _apiPartnerType {
    switch (_type) {
      case 'Distributor':
        return 'DISTRIBUTOR';
      case 'Corporate':
        return 'CORPORATE';
      case 'Installer':
        return 'INSTALLER';
      case 'End User':
        return 'END_USER';
      default:
        return 'RETAILER';
    }
  }

  String get _customerTypeKey => _apiPartnerType;

  List<String> get _stepLabels {
    if (_isRetailer) {
      return const [
        'OneID Details',
        'Business Profile',
        'Shops',
        'Credit & Terms',
        'KYC',
      ];
    }
    if (_isCorporate) {
      return const [
        'OneID Details',
        'Business Profile',
        'Offices',
        'Credit & Terms',
        'KYC',
      ];
    }
    if (_isDistributor) {
      return const [
        'OneID Details',
        'Business Profile',
        'Coverage Areas',
        'Warehouses',
        'KYC',
      ];
    }
    if (_isInstaller) {
      return const ['OneID Details', 'CNIC Identity', 'Location'];
    }
    if (_isEndUser) {
      return const ['Identity', 'Location'];
    }
    return const ['Details', 'Location', 'KYC'];
  }

  int get _totalSteps => _stepLabels.length;
  bool get _isLastFormStep => _formStep >= _totalSteps - 1;

  String get _continueLabel {
    if (_addShopMode) {
      return _busy ? 'Saving shop…' : 'Save shop';
    }
    if (_isLastFormStep) {
      if (_isInstaller) return 'Register Installer';
      if (_isEndUser) return 'Register End User';
      if (_startKyc && (_isRetailer || _isCorporate || _isDistributor)) {
        return 'Register & Start KYC';
      }
      return 'Register Partner';
    }
    if (_formStep == 0) {
      if (_isInstaller) return 'Continue To CNIC';
      if (_isEndUser) return 'Continue';
      return 'Continue To Business Profile';
    }
    if (_formStep == 1 && (_isRetailer || _isCorporate)) {
      return _isCorporate ? 'Continue To Offices' : 'Continue To Shops';
    }
    if (_formStep == 2 && (_isRetailer || _isCorporate)) {
      return 'Continue To Credit & Terms';
    }
    if (_formStep == 3 && (_isRetailer || _isCorporate)) {
      return 'Continue To KYC';
    }
    return 'Continue To ${_stepLabels[_formStep + 1]}';
  }

  String get _siteLabel => _isCorporate ? 'Office' : 'Shop';

  bool get _emailProvided => _email.text.trim().isNotEmpty;
  bool get _phoneVerificationRequired =>
      !_emailProvided && !_oneIdProfileLocked && (_usesOneId || _isEndUser);
  bool get _phoneVerifiedForCurrent {
    if (_phone_otp_token == null || _phone_otp_token!.isEmpty) return false;
    return _phone_otp_phone_key == _phone_key(_phone.text);
  }

  _ShopDraft get _currentShop => _shops[_activeShop];
  _CoverageDraft get _currentCoverage => _coverages[_activeCoverage];
  _WarehouseDraft get _currentWarehouse => _warehouses[_activeWarehouse];

  @override
  void dispose() {
    _lookup_advance_timer?.cancel();
    _place_focus_timer?.cancel();
    for (final c in [
      _lookupEmail,
      _lookupPhone,
      _name,
      _email,
      _phone,
      _countryController,
      _dobController,
      _cnic,
      _company,
      _ntn,
      _gst,
      _ftn,
      _yearEstablished,
      _yearsInDistribution,
      _businessWhatsapp,
      _creditLimit,
      _employees,
      _branches,
      _revenue,
      _purchases,
      _inventory,
      _address,
      _provinceField,
      _cityField,
      _businessCategorySummary,
      ..._shops.expand((s) => s.controllers),
      ..._coverages.expand((c) => c.controllers),
      ..._warehouses.expand((w) => w.controllers),
    ]) {
      c.dispose();
    }
    _mapController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final title = switch (_phase) {
      _OnboardPhase.success => 'Partner saved',
      _OnboardPhase.type => 'Onboard partner',
      _OnboardPhase.lookup => 'Lookup profile',
      _OnboardPhase.form => 'Register ${_type ?? 'partner'}',
    };
    return Scaffold(
      appBar: CxAppBar(
        title: title,
        subtitle: switch (_phase) {
          _OnboardPhase.type => 'Choose partner type',
          _OnboardPhase.lookup => 'Validate before registering',
          _OnboardPhase.form => 'Step ${_formStep + 1}',
          _OnboardPhase.success => 'Registration complete',
        },
      ),
      body: SoftPageBackground(
        child: SafeArea(
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 280),
            switchInCurve: Curves.easeOut,
            switchOutCurve: Curves.easeIn,
            child: KeyedSubtree(
              key: ValueKey('${_phase.name}_$_formStep'),
              child: switch (_phase) {
                _OnboardPhase.type => _typePhase(),
                _OnboardPhase.lookup => _lookupPhase(),
                _OnboardPhase.form => _formPhase(),
                _OnboardPhase.success => _successView(),
              },
            ),
          ),
        ),
      ),
      bottomNavigationBar: _phase == _OnboardPhase.form ||
              _phase == _OnboardPhase.lookup
          ? _bottomActions()
          : null,
    );
  }

  // ─── Phase: type picker ───────────────────────────────────────────────

  Widget _typePhase() => ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          const LiveApiNotice(),
          const SizedBox(height: 17),
          const Text(
            'Choose partner type',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 22),
          ),
          const SizedBox(height: 5),
          Text('Select the account you are registering. Lookup opens next.',
            style: TextStyle(color: Cx.textMuted(context)),
          ),
          const SizedBox(height: 20),
          for (final entry in const [
            (
              'Retailer',
              'I Retailer',
              'Individual retailer — OneID portal login',
              Icons.storefront_outlined
            ),
            (
              'Distributor',
              'Distributor',
              'Channel distributor — OneID portal login',
              Icons.local_shipping_outlined
            ),
            (
              'Corporate',
              'Corporate',
              'Business procurement — OneID login',
              Icons.apartment_rounded
            ),
            (
              'Installer',
              'Installer',
              'Field installer — OneID, CNIC, location',
              Icons.handyman_outlined
            ),
            (
              'End User',
              'End User / Walk-in Customer',
              'Walk-in / local record only',
              Icons.person_outline_rounded
            ),
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _TypeCard(
                title: entry.$2,
                subtitle: entry.$3,
                icon: entry.$4,
                selected: _type == entry.$1,
                onTap: () => _selectType(entry.$1),
              ),
            ),
          if (_catalogs_busy) ...[
            const SizedBox(height: 12),
            const Center(
              child: SizedBox(
                width: 28,
                height: 28,
                child: CircularProgressIndicator(strokeWidth: 2, color: brandRed),
              ),
            ),
          ],
        ],
      );

  Future<void> _selectType(String type) async {
    setState(() {
      _type = type;
      _catalogs_busy = true;
      _lookup_toast = null;
      _lookup_error = null;
      _lookup_scenario = null;
      _sameTypeConflictPartner = null;
      _addShopMode = false;
      _addShopRetailerId = null;
      _addShopRetailerLabel = null;
      _oneIdProfileLocked = false;
    });
    await Future.wait([
      _load_catalogs(),
      _load_geo_cities_for_pakistan(),
    ]);
    if (!mounted) return;
    setState(() {
      _catalogs_busy = false;
      _phase = _OnboardPhase.lookup;
      _formStep = 0;
    });
  }

  Future<void> _load_catalogs() async {
    try {
      final data = await widget.store.api.fetch_customer_registration_types();
      if (!mounted) return;
      setState(() {
        _businessTypeOpts =
            catalogFromApi(data['business_types'], fallback: businessTypesFallback);
        _retailerScaleOpts = catalogFromApi(
          data['retailer_scales'],
          fallback: retailerScalesFallback,
        );
        _shopFormatOpts =
            catalogFromApi(data['shop_formats'], fallback: shopFormatsFallback);
        _productCategoryOpts = catalogFromApi(
          data['product_categories'],
          fallback: productCategoriesFallback,
        );
        _businessCategoryOpts = catalogFromApi(
          data['business_categories'],
          fallback: businessCategoriesFallback,
        );
        _paymentTermsOpts =
            catalogFromApi(data['payment_terms'], fallback: paymentTermsFallback);
      });
    } catch (_) {
      // Fallbacks already set.
    }
  }

  // ─── Phase: lookup ────────────────────────────────────────────────────

  Widget _lookupPhase() => ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
        children: [
          const LiveApiNotice(),
          const SizedBox(height: 12),
          _partnerTypeEyebrow(),
          const SizedBox(height: 16),
          OnboardSurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Lookup Existing Profile',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                ),
                const SizedBox(height: 6),
                Text(
                  _isLocalOnlyLookup
                      ? 'Validate against your organization before opening the registration form. Registration fields stay hidden until lookup finishes.'
                      : 'Validate against OneID before opening the registration form. Registration fields stay hidden until lookup finishes.',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 13, height: 1.4),
                ),
                const SizedBox(height: 16),
                AppField(
                  label: 'Email',
                  hint: 'partner@example.com',
                  controller: _lookupEmail,
                  keyboardType: TextInputType.emailAddress,
                ),
                AppField(
                  label: 'Phone',
                  hint: '03001234567',
                  controller: _lookupPhone,
                  keyboardType: TextInputType.phone,
                ),
                OutlinedButton.icon(
                  onPressed: _lookup_busy ? null : _runLookup,
                  icon: _lookup_busy
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: brandRed,
                          ),
                        )
                      : Icon(Icons.manage_search_rounded),
                  label: Text(
                    _lookup_busy
                        ? 'Searching…'
                        : (_isLocalOnlyLookup
                            ? 'Search Local Database'
                            : 'Search OneID'),
                  ),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                  ),
                ),
                if (_lookup_error != null) ...[
                  const SizedBox(height: 12),
                  Text(
                    _lookup_error!,
                    style: const TextStyle(color: brandRed, fontSize: 12),
                  ),
                ],
              ],
            ),
          ),
          if (_lookup_toast != null) ...[
            const SizedBox(height: 14),
            _LookupToastCard(
              message: _lookup_toast!,
              onDismiss: () => setState(() => _lookup_toast = null),
            ),
          ],
          if (_lookup_scenario == 'D' && _sameTypeConflictPartner != null) ...[
            const SizedBox(height: 14),
            _sameTypeConflictCard(),
          ],
          const SizedBox(height: 16),
          TextButton(
            onPressed: () {
              _lookup_advance_timer?.cancel();
              setState(() {
                _phase = _OnboardPhase.type;
                _type = null;
                _lookup_toast = null;
                _lookup_error = null;
              });
            },
            child: const Text('Change partner type'),
          ),
        ],
      );

  Future<void> _runLookup() async {
    final email = _lookupEmail.text.trim();
    final phone = _lookupPhone.text.trim();
    if (email.isEmpty && phone.isEmpty) {
      setState(() {
        _lookup_error = _isLocalOnlyLookup
            ? 'Enter an email or phone number to search.'
            : 'Enter an email or phone number to search OneID.';
        _lookup_toast = null;
      });
      return;
    }
    setState(() {
      _lookup_busy = true;
      _lookup_error = null;
      _lookup_toast = null;
      _lookup_scenario = null;
      _oneIdProfileLocked = false;
    });
    try {
      final data = await widget.store.api.lookup_oneid(
        email: email.isEmpty ? null : email,
        phone: phone.isEmpty ? null : phone,
        country_code: 'PK',
        partner_type: _apiPartnerType,
      );
      if (!mounted) return;
      final scenario = classifyLookupOutcome(data);
      if (scenario == 'D') {
        Map<String, dynamic>? conflict;
        final existing = data['existing_same_type_partner'];
        if (existing is Map) {
          conflict = Map<String, dynamic>.from(existing);
        } else {
          final matches = data['same_type_matches'];
          if (matches is List &&
              matches.isNotEmpty &&
              matches.first is Map) {
            conflict =
                Map<String, dynamic>.from(matches.first as Map);
          }
        }
        setState(() {
          _lookup_busy = false;
          _lookup_scenario = 'D';
          _lookup_error = sameTypeConflictMessage;
          _lookup_toast = null;
          _sameTypeConflictPartner = conflict;
        });
        return;
      }
      final toast = lookupToastForScenario(
        scenario,
        localOnly: _isLocalOnlyLookup,
      );
      final match = pickLookupAutofillMatch(
        data,
        localOnly: _isLocalOnlyLookup,
      );
      if (match != null) _apply_lookup_match(match);
      // Prefill lookup values into form even without match.
      if (email.isNotEmpty && _email.text.trim().isEmpty) _email.text = email;
      if (phone.isNotEmpty && _phone.text.trim().isEmpty) {
        _phone.text = _normalize_phone_for_form(phone);
      }
      final locked = scenario == 'B' || data['has_oneid_account'] == true;
      setState(() {
        _lookup_busy = false;
        _lookup_scenario = scenario;
        _lookup_toast = toast;
        _oneIdProfileLocked = locked && !_isLocalOnlyLookup;
        if (match != null) {
          _location_locked = _should_lock_location(match);
        }
      });
      if (scenario == 'A' || scenario == 'B' || scenario == 'C') {
        _lookup_advance_timer?.cancel();
        _lookup_advance_timer = Timer(
          const Duration(milliseconds: lookupAutoAdvanceMs),
          () {
            if (!mounted) return;
            setState(() {
              _phase = _OnboardPhase.form;
              _formStep = 0;
            });
          },
        );
      }
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _lookup_busy = false;
        _lookup_error = error.message;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _lookup_busy = false;
        _lookup_error = '$error';
      });
    }
  }

  // ─── Phase: form wizard ───────────────────────────────────────────────

  Widget _formPhase() => Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
          children: [
            const LiveApiNotice(),
            const SizedBox(height: 10),
            _partnerTypeEyebrow(),
            const SizedBox(height: 12),
            if (!_addShopMode) ...[
              OnboardStepIndicator(total: _totalSteps, current: _formStep + 1),
              const SizedBox(height: 10),
              _StepChips(
                labels: _stepLabels,
                current: _formStep,
              ),
              const SizedBox(height: 16),
            ],
            if (_lookup_toast != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _LookupToastCard(
                  message: _lookup_toast!,
                  onDismiss: () => setState(() => _lookup_toast = null),
                ),
              ),
            _formStepBody(),
          ],
        ),
      );

  Widget _formStepBody() {
    if (_addShopMode) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          OnboardNoticeCard(
            icon: Icons.storefront_outlined,
            text:
                'Adding an outlet to ${_addShopRetailerLabel ?? 'this partner'}. Complete shop location and POC — registration is skipped.',
          ),
          const SizedBox(height: 14),
          _shopsStep(),
        ],
      );
    }
    if (_isInstaller) {
      return switch (_formStep) {
        0 => _oneIdDetailsStep(),
        1 => _cnicIdentityStep(),
        _ => _simpleLocationStep(requireCityAddress: true),
      };
    }
    if (_isEndUser) {
      return switch (_formStep) {
        0 => _endUserIdentityStep(),
        _ => _simpleLocationStep(requireCityAddress: false),
      };
    }
    if (_isDistributor) {
      return switch (_formStep) {
        0 => _oneIdDetailsStep(),
        1 => _distributorBusinessStep(),
        2 => _coverageStep(),
        3 => _warehouseStep(),
        _ => _kycStep(),
      };
    }
    // Retailer / Corporate
    return switch (_formStep) {
      0 => _oneIdDetailsStep(),
      1 => _businessProfileStep(),
      2 => _shopsStep(),
      3 => _creditTermsStep(),
      _ => _kycStep(),
    };
  }

  Widget _partnerTypeEyebrow() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('PARTNER TYPE',
            style: TextStyle(
              color: Cx.textMuted(context),
              fontSize: 11,
              fontWeight: FontWeight.w700,
              letterSpacing: 1.1,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            _typeDisplayLabel,
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
          ),
        ],
      );

  Widget _oneIdDetailsStep() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_isInstaller) ...[
            _installerLiteBusinessCard(),
            const SizedBox(height: 14),
          ],
          if (_oneIdLockBanner != null) ...[
            _SkyNotice(_oneIdLockBanner!),
            const SizedBox(height: 14),
          ],
          OnboardSurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        _oneIdSectionTitle,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 20,
                        ),
                      ),
                    ),
                    _RoleBadge(label: _grantRoleBadge),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  _oneIdProfileLocked
                      ? 'Locked from OneID profile'
                      : 'Primary person details for the OneID account.',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 13),
                ),
                const SizedBox(height: 16),
                AppField(
                  label: 'Full Name *',
                  hint: 'Muhammad Ali',
                  controller: _name,
                  readOnly: _oneIdProfileLocked,
                  validator: (v) {
                    final name = v?.trim() ?? '';
                    if (name.length < 3 || name.length > 49) {
                      return 'Use 3 to 49 characters';
                    }
                    return null;
                  },
                ),
                AppField(
                  label: 'Email Address',
                  hint: 'ali@example.com',
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  readOnly: _oneIdProfileLocked,
                  validator: (v) {
                    final email = v?.trim() ?? '';
                    if (email.isEmpty) return null;
                    if (!RegExp(r'^[^@]+@[^@]+\.[^@]+$').hasMatch(email)) {
                      return 'Enter a valid email';
                    }
                    return null;
                  },
                ),
                AppField(
                  label: 'Country *',
                  controller: _countryController,
                  readOnly: true,
                ),
                _mobileWithVerify(locked: _oneIdProfileLocked),
                if (_phoneVerificationRequired && !_phoneVerifiedForCurrent)
                  const Padding(
                    padding: EdgeInsets.only(bottom: 12),
                    child: OnboardNoticeCard(
                      icon: Icons.sms_outlined,
                      text:
                          'Phone verification is required when email is not provided. Verify the mobile number with OTP before continuing.',
                    ),
                  ),
                AppField(
                  label: 'Date Of Birth *',
                  hint: 'dd/mm/yyyy',
                  controller: _dobController,
                  readOnly: true,
                  onTap: _oneIdProfileLocked ? null : _pickDob,
                  suffix: Icon(Icons.calendar_today_outlined, size: 18),
                ),
                DropdownButtonFormField<String>(
                  initialValue: _gender,
                  decoration: const InputDecoration(labelText: 'Gender *'),
                  items: const [
                    DropdownMenuItem(value: 'Male', child: Text('Male')),
                    DropdownMenuItem(value: 'Female', child: Text('Female')),
                    DropdownMenuItem(value: 'Other', child: Text('Other')),
                  ],
                  onChanged: _oneIdProfileLocked
                      ? null
                      : (value) => setState(() => _gender = value),
                  validator: (value) => value == null ? 'Select gender' : null,
                ),
              ],
            ),
          ),
        ],
      );

  Widget _installerLiteBusinessCard() => OnboardSurfaceCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Business Profile',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
            ),
            const SizedBox(height: 12),
            AppField(
              label: 'Year Established',
              hint: 'e.g. 2015',
              controller: _yearEstablished,
              keyboardType: TextInputType.number,
            ),
            AppField(
              label: 'Business WhatsApp',
              hint: '03001234567',
              controller: _businessWhatsapp,
              keyboardType: TextInputType.phone,
            ),
          ],
        ),
      );

  Widget _endUserIdentityStep() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          OnboardSurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Business Profile',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                ),
                const SizedBox(height: 12),
                AppField(
                  label: 'Company Name',
                  hint: 'Company legal name',
                  controller: _company,
                ),
                _taxSection(endUser: true),
                AppField(
                  label: 'Year Established',
                  hint: 'e.g. 2015',
                  controller: _yearEstablished,
                  keyboardType: TextInputType.number,
                ),
                AppField(
                  label: 'Business WhatsApp',
                  hint: '03001234567',
                  controller: _businessWhatsapp,
                  keyboardType: TextInputType.phone,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          OnboardSurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Identification',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                ),
                const SizedBox(height: 6),
                Text('Local record only — no OneID account is created.',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
                ),
                const SizedBox(height: 14),
                AppField(
                  label: 'Full Name *',
                  hint: 'Muhammad Ali',
                  controller: _name,
                  validator: (v) {
                    final name = v?.trim() ?? '';
                    if (name.length < 3) return 'Name is required';
                    return null;
                  },
                ),
                AppField(
                  label: 'Email Address',
                  hint: 'ali@example.com',
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  validator: (v) {
                    final email = v?.trim() ?? '';
                    if (email.isEmpty) return null;
                    if (!RegExp(r'^[^@]+@[^@]+\.[^@]+$').hasMatch(email)) {
                      return 'Enter a valid email';
                    }
                    return null;
                  },
                ),
                _mobileWithVerify(locked: false),
                if (_phoneVerificationRequired && !_phoneVerifiedForCurrent)
                  const Padding(
                    padding: EdgeInsets.only(bottom: 8),
                    child: OnboardNoticeCard(
                      icon: Icons.sms_outlined,
                      text:
                          'Phone verification is required when email is not provided.',
                    ),
                  ),
              ],
            ),
          ),
        ],
      );

  Widget _mobileWithVerify({required bool locked}) => Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: AppField(
              label: 'Mobile Number *',
              hint: '03001234567',
              controller: _phone,
              keyboardType: TextInputType.phone,
              readOnly: locked,
              validator: (v) =>
                  v == null || v.replaceAll(RegExp(r'\D'), '').length < 10
                      ? 'Enter a valid mobile number'
                      : null,
            ),
          ),
          if (!locked) ...[
            const SizedBox(width: 8),
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: SizedBox(
                height: 48,
                child: FilledButton(
                  onPressed: _busy ? null : _openPhoneVerifyModal,
                  style: FilledButton.styleFrom(
                    backgroundColor: _phoneVerifiedForCurrent
                        ? const Color(0xFF23865A)
                        : brandRed,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    _phoneVerifiedForCurrent ? 'Verified' : 'Verify Phone',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 12,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ],
      );

  Widget _businessProfileStep() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            _stepLabels[_formStep],
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
          ),
          const SizedBox(height: 16),
          const SectionHeading('Business information'),
          const SizedBox(height: 10),
          AppField(
            label: 'Business Name *',
            hint: _isCorporate
                ? 'e.g. Acme Industries (Pvt) Ltd'
                : 'e.g. Raza Electronics',
            controller: _company,
            validator: (v) =>
                (v?.trim().isEmpty ?? true) ? 'Business name is required' : null,
          ),
          if (_isRetailer || _isCorporate) ...[
            AppField(
              label: 'Year Established',
              hint: 'e.g. 2015',
              controller: _yearEstablished,
              keyboardType: TextInputType.number,
            ),
            AppField(
              label: 'Business WhatsApp',
              hint: '03001234567',
              controller: _businessWhatsapp,
              keyboardType: TextInputType.phone,
            ),
          ],
          if (_isRetailer) ...[
            DropdownButtonFormField<String>(
              initialValue: _businessType,
              decoration: const InputDecoration(labelText: 'Business Type *'),
              items: [
                for (final o in _businessTypeOpts)
                  DropdownMenuItem(value: o.key, child: Text(o.label)),
              ],
              onChanged: (v) => setState(() => _businessType = v),
              validator: (v) => v == null ? 'Select business type' : null,
            ),
            const SizedBox(height: 14),
            DropdownButtonFormField<String>(
              initialValue: _retailerScale,
              decoration: const InputDecoration(labelText: 'Retailer Scale *'),
              items: [
                for (final o in _retailerScaleOpts)
                  DropdownMenuItem(value: o.key, child: Text(o.label)),
              ],
              onChanged: (v) => setState(() => _retailerScale = v),
              validator: (v) => v == null ? 'Select retailer scale' : null,
            ),
            const SizedBox(height: 16),
            const SectionHeading('Product Categories'),
            const SizedBox(height: 8),
            _multiChips(
              options: _productCategoryOpts,
              selected: _productCategories,
            ),
            const SizedBox(height: 12),
            const SectionHeading('Business Category'),
            const SizedBox(height: 8),
            AppField(
              label: 'Business categories',
              controller: _businessCategorySummary,
              readOnly: true,
              hint: 'Tap to select categories',
              suffix: const Icon(Icons.arrow_drop_down),
              onTap: _openBusinessCategoryPicker,
            ),
          ],
          const SizedBox(height: 18),
          const SectionHeading('Tax information'),
          const SizedBox(height: 10),
          _taxSection(),
          if (_isRetailer) ...[
            const SizedBox(height: 8),
            const SectionHeading('Size classification'),
            const SizedBox(height: 4),
            Text(
              'Shop size is collected on the Shops step.',
              style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
            ),
            const SizedBox(height: 10),
            _numberField('Employees', _employees),
            _numberField('Branches', _branches),
            _numberField('Monthly Revenue (PKR)', _revenue),
            _numberField('Monthly Purchase (PKR)', _purchases),
            _numberField('Inventory Value (PKR)', _inventory),
          ],
        ],
      );

  Widget _distributorBusinessStep() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Business Profile',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
          ),
          const SizedBox(height: 16),
          const SectionHeading('Business information'),
          const SizedBox(height: 10),
          AppField(
            label: 'Business Name *',
            controller: _company,
            validator: (v) =>
                (v?.trim().isEmpty ?? true) ? 'Business name is required' : null,
          ),
          DropdownButtonFormField<String>(
            initialValue: _businessType,
            decoration: const InputDecoration(labelText: 'Business Type *'),
            items: [
              for (final o in _businessTypeOpts)
                DropdownMenuItem(value: o.key, child: Text(o.label)),
            ],
            onChanged: (v) => setState(() => _businessType = v),
            validator: (v) => v == null ? 'Select business type' : null,
          ),
          const SizedBox(height: 14),
          AppField(
            label: 'Years in Distribution',
            controller: _yearsInDistribution,
            keyboardType: TextInputType.number,
          ),
          AppField(
            label: 'Requested Credit Limit (PKR)',
            controller: _creditLimit,
            keyboardType: TextInputType.number,
          ),
          DropdownButtonFormField<String>(
            initialValue: _paymentTerms,
            decoration: const InputDecoration(labelText: 'Payment Terms'),
            items: [
              for (final o in _paymentTermsOpts)
                DropdownMenuItem(value: o.key, child: Text(o.label)),
            ],
            onChanged: (v) => setState(() => _paymentTerms = v),
          ),
          const SizedBox(height: 18),
          const SectionHeading('Tax information'),
          const SizedBox(height: 10),
          _taxSection(),
        ],
      );
             
  Widget _taxSection({bool endUser = false}) {
    final options = endUser
        ? taxRegistrationTypes.where((o) => o.key != 'FTN').toList()
        : taxRegistrationTypes;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Tax Registration Type',
          style: TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 13,
            color: Cx.text(context),
          ),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final o in options)
              _OnboardPillChip(
                label: o.label,
                selected: _taxRegistrationType == o.key,
                onSelected: (_) =>
                    setState(() => _taxRegistrationType = o.key),
              ),
          ],
        ),
        const SizedBox(height: 12),
        if (_taxRegistrationType == 'NTN')
          AppField(
            label: 'NTN Number *',
            hint: 'Enter NTN number',
            controller: _ntn,
            validator: (v) =>
                (v?.trim().isEmpty ?? true) ? 'NTN is required' : null,
          ),
        if (!endUser && _taxRegistrationType == 'FTN')
          AppField(
            label: 'FTN Number *',
            hint: 'Enter FTN number',
            controller: _ftn,
            validator: (v) =>
                (v?.trim().isEmpty ?? true) ? 'FTN is required' : null,
          ),
        if (!endUser)
          AppField(
            label: 'GST Number',
            hint: 'Enter GST / STRN number',
            controller: _gst,
          ),
      ],
    );
  }

  Widget _shopsStep() {
    final shop = _currentShop;
    final isOffice = _isCorporate;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          isOffice ? 'Offices' : 'Shops',
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
        ),
        const SizedBox(height: 4),
        Text(
          'Add every ${isOffice ? 'office' : 'branch'} now (min 1, max 3 during onboarding).',
          style: TextStyle(color: Cx.textMuted(context), fontSize: 13),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            for (var i = 0; i < _shops.length; i++)
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: _OnboardPillChip(
                  label: '$_siteLabel ${i + 1}',
                  selected: _activeShop == i,
                  onSelected: (_) => setState(() => _activeShop = i),
                ),
              ),
            if (_shops.length < 3)
              IconButton(
                onPressed: () => setState(() {
                  _shops.add(_ShopDraft());
                  _activeShop = _shops.length - 1;
                }),
                icon: Icon(Icons.add_circle_outline, color: brandRed),
              ),
            if (_shops.length > 1)
              IconButton(
                onPressed: () => setState(() {
                  final removed = _shops.removeAt(_activeShop);
                  for (final c in removed.controllers) {
                    c.dispose();
                  }
                  _activeShop = _activeShop.clamp(0, _shops.length - 1);
                }),
                icon: Icon(Icons.remove_circle_outline, color: Cx.textMuted(context)),
              ),
          ],
        ),
        const SizedBox(height: 8),
        AppField(
          label: '$_siteLabel Name *',
          controller: shop.name,
          validator: (v) =>
              (v?.trim().isEmpty ?? true) ? 'Name is required' : null,
        ),
        if (!isOffice) ...[
          DropdownButtonFormField<String>(
            initialValue:
                shop.format.isEmpty ? null : shop.format,
            decoration: const InputDecoration(labelText: 'Format'),
            items: [
              for (final o in _shopFormatOpts)
                DropdownMenuItem(value: o.key, child: Text(o.label)),
            ],
            onChanged: (v) => setState(() => shop.format = v ?? ''),
          ),
          const SizedBox(height: 14),
          AppField(
            label: 'Size (sq ft)',
            controller: shop.sizeSqft,
            keyboardType: TextInputType.number,
          ),
        ],
        const SectionHeading('Primary POC'),
        const SizedBox(height: 8),
        AppField(
          label: 'Full Name *',
          controller: shop.pocName,
          validator: (v) =>
              (v?.trim().isEmpty ?? true) ? 'POC name is required' : null,
        ),
        AppField(label: 'Designation', controller: shop.pocDesignation),
        AppField(
          label: 'Email',
          controller: shop.pocEmail,
          keyboardType: TextInputType.emailAddress,
        ),
        AppField(
          label: 'Phone',
          controller: shop.pocPhone,
          keyboardType: TextInputType.phone,
        ),
        AppField(
          label: 'Country',
          controller: shop.countryField,
          readOnly: true,
        ),
        _geoPickersFor(
          province: shop.province,
          city: shop.city,
          provinceController: shop.provinceField,
          cityController: shop.cityField,
          onProvince: (v) {
            setState(() {
              shop.setProvince(v);
              shop.setCity(null);
            });
            _province = v;
            _provinceField.text = v;
            _city = null;
            _cityField.clear();
            _focus_map_on_place();
          },
          onCity: (v) {
            setState(() => shop.setCity(v));
            _city = v;
            _cityField.text = v;
            _focus_map_on_place();
          },
        ),
        AppField(
          label: 'Live Address *',
          controller: shop.address,
          maxLines: 2,
          validator: (v) =>
              (v?.trim().isEmpty ?? true) ? 'Address is required' : null,
        ),
        _mapBlock(
          pin: shop.pin ?? _location,
          onPin: (p) => setState(() {
            shop.pin = p;
            _location = p;
          }),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: _busy ? null : _useCurrentLocation,
          icon: Icon(Icons.my_location_rounded),
          label: Text(_busy ? 'Getting location…' : 'Use Current Location'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(46),
          ),
        ),
        const SizedBox(height: 16),
        SectionHeading('$_siteLabel pictures'),
        const SizedBox(height: 4),
        Text(
          'Optional · ${shop.photos.length}/5 · max 5 MB each',
          style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: shop.photos.length >= 5
                    ? null
                    : () => _pickShopPhoto(shop, ImageSource.camera),
                icon: const Icon(Icons.camera_alt_outlined),
                label: const Text('Camera'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: shop.photos.length >= 5
                    ? null
                    : () => _pickShopGallery(shop),
                icon: Icon(Icons.photo_library_outlined),
                label: const Text('Gallery'),
              ),
            ),
          ],
        ),
        if (shop.photos.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final photo in shop.photos)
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
          ),
        if (!isOffice) ...[
          const SizedBox(height: 16),
          const SectionHeading('Company banner'),
          RadioGroup<String>(
            groupValue: shop.bannerChoice,
            onChanged: (v) {
              if (v != null) setState(() => shop.bannerChoice = v);
            },
            child: const Column(
              children: [
                RadioListTile<String>(
                  value: 'installed',
                  title: Text('Already installed'),
                  contentPadding: EdgeInsets.zero,
                ),
                RadioListTile<String>(
                  value: 'wants',
                  title: Text('Wants a banner'),
                  contentPadding: EdgeInsets.zero,
                ),
                RadioListTile<String>(
                  value: 'none',
                  title: Text('Does not want a banner'),
                  contentPadding: EdgeInsets.zero,
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _creditTermsStep() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Credit & Terms',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
          ),
          const SizedBox(height: 10),
          const Text(
            'Credit Limit & Settlement',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
          ),
          const SizedBox(height: 4),
          Text('Request a credit limit and settlement terms. Credit stays pending until an admin approves it on the partner profile.',
            style: TextStyle(color: Cx.textMuted(context), fontSize: 12, height: 1.4),
          ),
          const SizedBox(height: 16),
          AppField(
            label: 'Requested Credit Limit (PKR)',
            hint: 'e.g. 500000',
            controller: _creditLimit,
            keyboardType: TextInputType.number,
          ),
          DropdownButtonFormField<String>(
            initialValue: _paymentTerms,
            decoration: const InputDecoration(
              labelText: 'How They Pay For Stock',
              hintText: 'Choose when they settle invoices…',
            ),
            items: [
              for (final o in _paymentTermsOpts)
                DropdownMenuItem(value: o.key, child: Text(o.label)),
            ],
            onChanged: (v) => setState(() => _paymentTerms = v),
          ),
          const SizedBox(height: 8),
          Text('Contractual terms are managed later on the partner profile (Contractual Terms).',
            style: TextStyle(color: Cx.textMuted(context), fontSize: 11, height: 1.4),
          ),
        ],
      );

  Widget _coverageStep() {
    final cov = _currentCoverage;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Coverage Areas',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            for (var i = 0; i < _coverages.length; i++)
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: _OnboardPillChip(
                  label: 'Area ${i + 1}',
                  selected: _activeCoverage == i,
                  onSelected: (_) => setState(() => _activeCoverage = i),
                ),
              ),
            if (_coverages.length < 3)
              IconButton(
                onPressed: () => setState(() {
                  _coverages.add(_CoverageDraft());
                  _activeCoverage = _coverages.length - 1;
                }),
                icon: const Icon(Icons.add_circle_outline, color: brandRed),
              ),
            if (_coverages.length > 1)
              IconButton(
                onPressed: () => setState(() {
                  final removed = _coverages.removeAt(_activeCoverage);
                  for (final c in removed.controllers) {
                    c.dispose();
                  }
                  _activeCoverage =
                      _activeCoverage.clamp(0, _coverages.length - 1);
                }),
                icon: Icon(
                  Icons.remove_circle_outline,
                  color: Cx.textMuted(context),
                ),
              ),
          ],
        ),
        AppField(
          label: 'Country',
          controller: cov.countryField,
          readOnly: true,
        ),
        _geoPickersFor(
          province: cov.province,
          city: cov.city,
          provinceController: cov.provinceField,
          cityController: cov.cityField,
          onProvince: (v) => setState(() {
            cov.setProvince(v);
            cov.setCity(null);
          }),
          onCity: (v) => setState(() => cov.setCity(v)),
        ),
        DropdownButtonFormField<String>(
          initialValue: cov.scope,
          decoration: const InputDecoration(labelText: 'Coverage Scope'),
          items: [
            for (final o in coverageScopeOptions)
              DropdownMenuItem(value: o.key, child: Text(o.label)),
          ],
          onChanged: (v) => setState(() => cov.scope = v ?? 'ENTIRE_CITY'),
        ),
        if (cov.scope == 'SPECIFIC_AREAS') ...[
          const SizedBox(height: 14),
          AppField(
            label: 'Specific Areas',
            controller: cov.areasText,
            maxLines: 2,
          ),
        ],
        const SizedBox(height: 14),
        AppField(
          label: 'Estimated Retailers',
          controller: cov.estimatedRetailers,
          keyboardType: TextInputType.number,
        ),
        AppField(
          label: 'POC Full Name *',
          controller: cov.pocName,
          validator: (v) =>
              (v?.trim().isEmpty ?? true) ? 'POC name is required' : null,
        ),
        AppField(label: 'POC Designation', controller: cov.pocDesignation),
        AppField(
          label: 'POC Phone',
          controller: cov.pocPhone,
          keyboardType: TextInputType.phone,
        ),
        AppField(
          label: 'POC Email',
          controller: cov.pocEmail,
          keyboardType: TextInputType.emailAddress,
        ),
      ],
    );
  }

  Widget _warehouseStep() {
    final wh = _currentWarehouse;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Warehouses',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            for (var i = 0; i < _warehouses.length; i++)
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: _OnboardPillChip(
                  label: 'Warehouse ${i + 1}',
                  selected: _activeWarehouse == i,
                  onSelected: (_) => setState(() => _activeWarehouse = i),
                ),
              ),
            if (_warehouses.length < 3)
              IconButton(
                onPressed: () => setState(() {
                  _warehouses.add(_WarehouseDraft());
                  _activeWarehouse = _warehouses.length - 1;
                }),
                icon: const Icon(Icons.add_circle_outline, color: brandRed),
              ),
            if (_warehouses.length > 1)
              IconButton(
                onPressed: () => setState(() {
                  final removed = _warehouses.removeAt(_activeWarehouse);
                  for (final c in removed.controllers) {
                    c.dispose();
                  }
                  _activeWarehouse =
                      _activeWarehouse.clamp(0, _warehouses.length - 1);
                }),
                icon: Icon(
                  Icons.remove_circle_outline,
                  color: Cx.textMuted(context),
                ),
              ),
          ],
        ),
        AppField(
          label: 'Warehouse Name (optional)',
          controller: wh.name,
        ),
        _geoPickersFor(
          province: wh.province,
          city: wh.city,
          provinceController: wh.provinceField,
          cityController: wh.cityField,
          onProvince: (v) {
            setState(() {
              wh.setProvince(v);
              wh.setCity(null);
            });
            _province = v;
            _provinceField.text = v;
            _focus_map_on_place();
          },
          onCity: (v) {
            setState(() => wh.setCity(v));
            _city = v;
            _cityField.text = v;
            _focus_map_on_place();
          },
        ),
        AppField(
          label: 'Address *',
          controller: wh.address,
          maxLines: 2,
          validator: (v) =>
              (v?.trim().isEmpty ?? true) ? 'Address is required' : null,
        ),
        _mapBlock(
          pin: wh.pin ?? _location,
          onPin: (p) => setState(() {
            wh.pin = p;
            _location = p;
          }),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: _busy ? null : _useCurrentLocation,
          icon: const Icon(Icons.my_location_rounded),
          label: const Text('Use Current Location'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(46),
          ),
        ),
        const SizedBox(height: 14),
        AppField(
          label: 'Storage Capacity',
          controller: wh.capacity,
          keyboardType: TextInputType.number,
        ),
        DropdownButtonFormField<String>(
          initialValue: wh.capacityUnit,
          decoration: const InputDecoration(labelText: 'Capacity Unit'),
          items: [
            for (final o in storageCapacityUnits)
              DropdownMenuItem(value: o.key, child: Text(o.label)),
          ],
          onChanged: (v) =>
              setState(() => wh.capacityUnit = v ?? 'BATTERY_UNITS'),
        ),
        const SizedBox(height: 14),
        AppField(
          label: 'Staff Count',
          controller: wh.staff,
          keyboardType: TextInputType.number,
        ),
        DropdownButtonFormField<String>(
          initialValue: wh.fleet,
          decoration: const InputDecoration(labelText: 'Delivery Fleet'),
          items: [
            for (final o in deliveryFleetOptions)
              DropdownMenuItem(value: o.key, child: Text(o.label)),
          ],
          onChanged: (v) => setState(() => wh.fleet = v ?? 'NONE'),
        ),
      ],
    );
  }

  Widget _cnicIdentityStep() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'CNIC Identity',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
          ),
          const SizedBox(height: 16),
          AppField(
            label: 'CNIC Number *',
            hint: '12345-1234567-1',
            controller: _cnic,
            keyboardType: TextInputType.number,
            validator: (v) {
              final digits = (v ?? '').replaceAll(RegExp(r'\D'), '');
              if (digits.length != 13) {
                return 'Enter a valid 13-digit CNIC';
              }
              return null;
            },
            onTap: null,
          ),
          const SizedBox(height: 8),
          const OnboardNoticeCard(
            icon: Icons.warning_amber_rounded,
            text:
                'Sensitive identity data. Collect the CNIC number and optional front/back scans to verify installer identity. Use only for onboarding verification.',
          ),
        ],
      );

  Widget _simpleLocationStep({required bool requireCityAddress}) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Location',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 21),
          ),
          const SizedBox(height: 16),
          if (_location_locked)
            const Padding(
              padding: EdgeInsets.only(bottom: 12),
              child: OnboardNoticeCard(
                icon: Icons.lock_outline_rounded,
                text:
                    'Province and city are locked from the existing profile. You can still set the pin and street address.',
              ),
            ),
          _geoPickersFor(
            province: _province,
            city: _city,
            provinceController: _provinceField,
            cityController: _cityField,
            locked: _location_locked,
            onProvince: (v) {
              setState(() {
                _province = v;
                _provinceField.text = v;
                _city = null;
                _cityField.clear();
              });
              _focus_map_on_place();
            },
            onCity: (v) {
              setState(() {
                _city = v;
                _cityField.text = v;
              });
              _focus_map_on_place();
            },
          ),
          AppField(
            label: requireCityAddress ? 'Live Address *' : 'Address',
            controller: _address,
            maxLines: 2,
            validator: requireCityAddress
                ? (v) => (v?.trim().isEmpty ?? true)
                    ? 'Address is required'
                    : null
                : null,
          ),
          _mapBlock(
            pin: _location,
            onPin: (p) => setState(() => _location = p),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: _busy ? null : _useCurrentLocation,
            icon: Icon(Icons.my_location_rounded),
            label: Text(_busy ? 'Getting location…' : 'Use Current Location'),
            style: OutlinedButton.styleFrom(
              minimumSize: const Size.fromHeight(46),
            ),
          ),
        ],
      );

  Widget _kycStep() => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Review & Submit / KYC (Optional)',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 20),
          ),
          const SizedBox(height: 6),
          Text('Choose whether to open a KYC application now or finish registration first.',
            style: TextStyle(color: Cx.textMuted(context), fontSize: 13),
          ),
          const SizedBox(height: 16),
          OnboardSurfaceCard(
            child: RadioGroup<bool>(
              groupValue: _startKyc,
              onChanged: (value) {
                if (value != null) setState(() => _startKyc = value);
              },
              child: const Column(
                children: [
                  RadioListTile<bool>(
                    value: false,
                    title: Text(
                      'Complete KYC later',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      'Register now; KYC can be started anytime under Partners → KYC.',
                    ),
                    contentPadding: EdgeInsets.zero,
                  ),
                  Divider(height: 8),
                  RadioListTile<bool>(
                    value: true,
                    title: Text(
                      'Start KYC at registration',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      'Create a KYC application now with details from this registration.',
                    ),
                    contentPadding: EdgeInsets.zero,
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          const OnboardNoticeCard(
            icon: Icons.cloud_done_outlined,
            text:
                'Registering creates the partner on OneID and the sales portal. KYC can start now or later from Partners → KYC.',
          ),
        ],
      );

  Widget _geoPickersFor({
    required String? province,
    required String? city,
    required TextEditingController provinceController,
    required TextEditingController cityController,
    required void Function(String) onProvince,
    required void Function(String) onCity,
    bool locked = false,
  }) {
    return Column(
      children: [
        AppField(
          label: 'Province *',
          controller: provinceController,
          readOnly: true,
          hint: 'Select province',
          suffix: Icon(locked ? Icons.lock_outline : Icons.arrow_drop_down),
          onTap: locked
              ? null
              : () async {
                  final selected = await _pick_string_option(
                    title: 'Select province',
                    options: _provinceList,
                    selected: province,
                  );
                  if (selected != null) onProvince(selected);
                },
          validator: (_) =>
              (province == null || province.isEmpty) ? 'Province is required' : null,
        ),
        if (_loading_cities)
          const Padding(
            padding: EdgeInsets.only(bottom: 8),
            child: LinearProgressIndicator(color: brandRed, minHeight: 2),
          ),
        AppField(
          label: 'City *',
          controller: cityController,
          readOnly: true,
          hint: locked
              ? 'Locked from existing profile'
              : (_loading_cities
                  ? 'Loading cities from OneID…'
                  : (_city_options.isEmpty
                      ? 'City list unavailable — retry'
                      : 'Tap to select city')),
          suffix: Icon(locked ? Icons.lock_outline : Icons.arrow_drop_down),
          onTap: locked
              ? null
              : (_city_picker_enabled
                  ? () async {
                      final options = province != null &&
                              _api_cities_by_province[province]?.isNotEmpty ==
                                  true
                          ? _api_cities_by_province[province]!
                          : _city_options;
                      final selected = await _pick_string_option(
                        title: 'Select city',
                        options: options,
                        selected: city,
                        searchable: true,
                      );
                      if (selected != null) onCity(selected);
                    }
                  : (_loading_cities ? null : _load_geo_cities_for_pakistan)),
          validator: (_) =>
              (city == null || city.isEmpty) ? 'City is required' : null,
        ),
      ],
    );
  }

  Widget _mapBlock({
    required LatLng? pin,
    required void Function(LatLng) onPin,
  }) {
    final center = pin ?? const LatLng(31.5204, 74.3587);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          height: 245,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: FlutterMap(
              mapController: _mapController,
              options: MapOptions(
                initialCenter: center,
                initialZoom: _map_zoom,
                onTap: (_, point) => onPin(point),
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'pk.chargex.sales',
                ),
                if (pin != null)
                  MarkerLayer(
                    markers: [
                      Marker(
                        point: pin,
                        width: 42,
                        height: 48,
                        child: Icon(Icons.location_pin,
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
        if (pin != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              'Pinned: ${pin.latitude.toStringAsFixed(6)}, ${pin.longitude.toStringAsFixed(6)}',
              style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
            ),
          ),
      ],
    );
  }

  Widget _multiChips({
    required List<({String key, String label})> options,
    required List<String> selected,
  }) =>
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final o in options)
            _OnboardPillChip(
              label: o.label,
              selected: selected.contains(o.key),
              compact: true,
              onSelected: (on) => setState(() {
                if (on) {
                  selected.add(o.key);
                } else {
                  selected.remove(o.key);
                }
              }),
            ),
        ],
      );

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

  // ─── Bottom actions ───────────────────────────────────────────────────

  Widget _bottomActions() {
    if (_phase == _OnboardPhase.lookup) {
      return SafeArea(
        minimum: const EdgeInsets.fromLTRB(18, 8, 18, 12),
        child: OutlinedButton(
          onPressed: () {
            _lookup_advance_timer?.cancel();
            setState(() {
              _phase = _OnboardPhase.type;
              _type = null;
            });
          },
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(50),
          ),
          child: const Text('Change partner type'),
        ),
      );
    }

    final nextLabel = _continueLabel;
    final backLabel =
        _formStep == 0 ? 'Back To Lookup' : 'Back';

    return SafeArea(
      minimum: const EdgeInsets.fromLTRB(18, 8, 18, 12),
      child: Row(
        children: [
          Expanded(
            child: OutlinedButton(
              onPressed: _busy ? null : _goBack,
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(50),
              ),
              child: Text(backLabel),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            flex: 2,
            child: PrimaryButton(
              label: nextLabel,
              icon: _isLastFormStep
                  ? Icons.check_rounded
                  : Icons.arrow_forward_rounded,
              enabled: !_busy,
              onPressed: _next,
            ),
          ),
        ],
      ),
    );
  }

  void _goBack() {
    if (_addShopMode) {
      setState(() {
        _addShopMode = false;
        _addShopRetailerId = null;
        _addShopRetailerLabel = null;
        _phase = _OnboardPhase.lookup;
        _formStep = 0;
      });
      return;
    }
    if (_formStep == 0) {
      setState(() {
        _phase = _OnboardPhase.lookup;
        _lookup_advance_timer?.cancel();
      });
      return;
    }
    setState(() => _formStep--);
  }

  Future<void> _next() async {
    if (_phase != _OnboardPhase.form) return;

    // Validate current step lightly.
    if (!(_formKey.currentState?.validate() ?? false)) return;

    if (_formStep == 0) {
      if (_usesOneId) {
        if (_dateOfBirth == null) {
          _message('Choose a date of birth to continue.');
          return;
        }
        if (_gender == null) {
          _message('Select gender to continue.');
          return;
        }
      }
      if (_phoneVerificationRequired && !_phoneVerifiedForCurrent) {
        _message('Verify the mobile number with OTP before continuing.');
        await _openPhoneVerifyModal();
        if (!mounted || !_phoneVerifiedForCurrent) return;
      }
    }

    if (_isInstaller && _formStep == 1) {
      final digits = _cnic.text.replaceAll(RegExp(r'\D'), '');
      if (digits.length != 13) {
        _message('Enter a valid 13-digit CNIC.');
        return;
      }
      // Format CNIC nicely.
      _cnic.text =
          '${digits.substring(0, 5)}-${digits.substring(5, 12)}-${digits.substring(12)}';
    }

    if (_addShopMode) {
      if (!(_formKey.currentState?.validate() ?? false)) return;
      final shopError = _validateAllShops();
      if (shopError != null) {
        _message(shopError);
        return;
      }
      if (_busy) return;
      setState(() => _busy = true);
      try {
        await _submitAddShop();
      } finally {
        if (mounted) setState(() => _busy = false);
      }
      return;
    }

    if (_hasShopsStep && _formStep == 2) {
      final shopError = _validateAllShops();
      if (shopError != null) {
        _message(shopError);
        return;
      }
    }

    if (_isDistributor && _formStep == 2) {
      final covError = _validateAllCoverages();
      if (covError != null) {
        _message(covError);
        return;
      }
    }

    if (_isDistributor && _formStep == 3) {
      final whError = _validateAllWarehouses();
      if (whError != null) {
        _message(whError);
        return;
      }
    }

    if ((_isInstaller || _isEndUser) && _isLastFormStep) {
      if (_isInstaller &&
          (_city == null || _address.text.trim().isEmpty)) {
        _message('City and address are required.');
        return;
      }
    }

    if (!_isLastFormStep) {
      setState(() => _formStep++);
      return;
    }

    if (_busy) return;
    setState(() => _busy = true);
    try {
      await _register_partner();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  // ─── Success ──────────────────────────────────────────────────────────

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
        Text('Partner registered',
          textAlign: TextAlign.center,
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 24),
        ),
        const SizedBox(height: 7),
        Text(
          _isEndUser
              ? 'Local partner record created.'
              : 'Account created via OneID and the sales portal.',
          textAlign: TextAlign.center,
          style: TextStyle(color: Cx.textMuted(context)),
        ),
        const SizedBox(height: 24),
        OnboardSurfaceCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _SuccessInfo(label: 'Partner ID', value: partner.id),
              _SuccessInfo(label: 'Name', value: partner.name),
              _SuccessInfo(label: 'Type', value: partner.type),
              _SuccessInfo(label: 'Email', value: partner.email),
              _SuccessInfo(
                label: 'KYC',
                value: _startKyc
                    ? 'Application started'
                    : 'Skipped · complete later',
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        PrimaryButton(
          label: 'Register another partner',
          icon: Icons.person_add_alt_1_rounded,
          onPressed: _resetForAnother,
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

  void _resetForAnother() {
    _lookup_advance_timer?.cancel();
    setState(() {
      _phase = _OnboardPhase.type;
      _formStep = 0;
      _type = null;
      _createdPartner = null;
      _startKyc = false;
      _oneIdProfileLocked = false;
      _location_locked = false;
      _lookup_toast = null;
      _lookup_error = null;
      _lookup_scenario = null;
      _sameTypeConflictPartner = null;
      _addShopMode = false;
      _addShopRetailerId = null;
      _addShopRetailerLabel = null;
      _businessCategorySummary.clear();
      _phone_otp_token = null;
      _phone_otp_phone_key = null;
      _gender = null;
      _dateOfBirth = null;
      _location = null;
      _province = null;
      _city = null;
      _taxRegistrationType = 'NOT_REGISTERED';
      _businessType = null;
      _retailerScale = null;
      _paymentTerms = null;
      _productCategories.clear();
      _businessCategories.clear();
      for (final c in [
        _lookupEmail,
        _lookupPhone,
        _name,
        _email,
        _phone,
        _dobController,
        _cnic,
        _company,
        _ntn,
        _gst,
        _ftn,
        _yearEstablished,
        _yearsInDistribution,
        _businessWhatsapp,
        _creditLimit,
        _employees,
        _branches,
        _revenue,
        _purchases,
        _inventory,
        _address,
        _provinceField,
        _cityField,
      ]) {
        c.clear();
      }
      for (final s in _shops) {
        for (final c in s.controllers) {
          c.dispose();
        }
      }
      for (final c in _coverages) {
        for (final x in c.controllers) {
          x.dispose();
        }
      }
      for (final w in _warehouses) {
        for (final c in w.controllers) {
          c.dispose();
        }
      }
      _shops = [_ShopDraft()];
      _activeShop = 0;
      _coverages = [_CoverageDraft()];
      _activeCoverage = 0;
      _warehouses = [_WarehouseDraft()];
      _activeWarehouse = 0;
    });
  }

  // ─── Register payload ─────────────────────────────────────────────────

  Future<void> _register_partner() async {
    if (_lookup_scenario == 'D') {
      _message(sameTypeConflictMessage);
      return;
    }

    final isDistributor = _isDistributor;
    final isInstaller = _isInstaller;
    final isEndUser = _isEndUser;
    final isCorporate = _isCorporate;
    final isRetailer = _isRetailer;
    final createKyc =
        (isRetailer || isCorporate || isDistributor) ? _startKyc : false;

    final payload = <String, dynamic>{
      'partner_type': isDistributor ? 'DISTRIBUTOR' : 'RETAILER',
      if (!isDistributor) 'customer_type': _customerTypeKey,
      'fullname': _name.text.trim(),
      if (_email.text.trim().isNotEmpty)
        'email': _email.text.trim().toLowerCase(),
      'phone': _normalizedPhone(),
      'country_code': 'PK',
      'country': 'Pakistan',
      'create_kyc': createKyc,
    };

    if (_usesOneId) {
      payload['dob'] = _dobController.text.trim();
      payload['gender'] = (_gender ?? 'male').toLowerCase();
      // OneID types (incl. Installer) get an auto password; End User does not.
      payload['password'] = generate_registration_password();
    }

    if (isInstaller) {
      payload['retailer_type'] = 'PROJECT';
      payload['cnic_number'] = _cnic.text.trim();
      payload['create_kyc'] = false;
      payload['province'] = _province;
      payload['city'] = _city;
      payload['address'] = _address.text.trim();
      if (_yearEstablished.text.trim().isNotEmpty) {
        payload['year_established'] =
            num.tryParse(_yearEstablished.text.trim());
      }
      if (_businessWhatsapp.text.trim().isNotEmpty) {
        payload['business_whatsapp'] = _businessWhatsapp.text.trim();
      }
      if (_location != null) {
        payload['location_pin'] = {
          'lat': _location!.latitude,
          'lng': _location!.longitude,
        };
      }
    } else if (isEndUser) {
      payload['retailer_type'] = 'DIRECT_CUSTOMER';
      payload['create_kyc'] = false;
      if (_company.text.trim().isNotEmpty) {
        payload['company_name'] = _company.text.trim();
      }
      _applyTaxToPayload(payload);
      if (_yearEstablished.text.trim().isNotEmpty) {
        payload['year_established'] =
            num.tryParse(_yearEstablished.text.trim());
      }
      if (_businessWhatsapp.text.trim().isNotEmpty) {
        payload['business_whatsapp'] = _businessWhatsapp.text.trim();
      }
      if (_province != null) payload['province'] = _province;
      if (_city != null) payload['city'] = _city;
      if (_address.text.trim().isNotEmpty) {
        payload['address'] = _address.text.trim();
      }
      if (_location != null) {
        payload['location_pin'] = {
          'lat': _location!.latitude,
          'lng': _location!.longitude,
        };
      }
    } else if (isDistributor) {
      payload['company_name'] = _company.text.trim();
      if (_businessType != null) payload['business_type'] = _businessType;
      if (_yearsInDistribution.text.trim().isNotEmpty) {
        payload['years_in_distribution'] = _yearsInDistribution.text.trim();
      }
      _applyTaxToPayload(payload);
      payload['credit_limit_pkr'] =
          num.tryParse(_creditLimit.text.trim()) ?? 0;
      if (_paymentTerms != null) payload['payment_terms'] = _paymentTerms;
      payload['coverage_areas'] = _buildCoveragePayload();
      payload['warehouses'] = _buildWarehousePayload();
      final primaryCov = (payload['coverage_areas'] as List?)?.cast<Map?>().firstOrNull;
      if (primaryCov != null) {
        payload['city'] = primaryCov['city'];
        payload['province'] = primaryCov['province'];
      }
      final primaryWh =
          (payload['warehouses'] as List?)?.cast<Map?>().firstOrNull;
      if (primaryWh != null) {
        payload['address'] = primaryWh['address'];
        payload['location_pin'] = primaryWh['location_pin'];
      }
    } else {
      // Retailer / Corporate
      payload['retailer_type'] = isCorporate ? 'DIRECT' : 'INDEPENDENT';
      payload['company_name'] = _company.text.trim();
      _applyTaxToPayload(payload);
      if (_yearEstablished.text.trim().isNotEmpty) {
        payload['year_established'] =
            num.tryParse(_yearEstablished.text.trim());
      }
      if (_businessWhatsapp.text.trim().isNotEmpty) {
        payload['business_whatsapp'] = _businessWhatsapp.text.trim();
      }
      if (isRetailer) {
        if (_businessType != null) payload['business_type'] = _businessType;
        if (_retailerScale != null) payload['retailer_scale'] = _retailerScale;
        if (_productCategories.isNotEmpty) {
          payload['product_categories'] = List<String>.from(_productCategories);
        }
        if (_businessCategories.isNotEmpty) {
          payload['category_tags'] = List<String>.from(_businessCategories);
        }
        payload['classification_inputs'] = {
          if (_employees.text.trim().isNotEmpty)
            'employees': num.tryParse(_employees.text.trim()),
          if (_branches.text.trim().isNotEmpty)
            'branches': num.tryParse(_branches.text.trim()),
          if (_revenue.text.trim().isNotEmpty)
            'monthly_revenue_pkr': num.tryParse(_revenue.text.trim()),
          if (_purchases.text.trim().isNotEmpty)
            'monthly_purchase_pkr': num.tryParse(_purchases.text.trim()),
          if (_inventory.text.trim().isNotEmpty)
            'inventory_value_pkr': num.tryParse(_inventory.text.trim()),
        };
      }
      payload['credit_limit_pkr'] =
          num.tryParse(_creditLimit.text.trim()) ?? 0;
      if (_paymentTerms != null) payload['payment_terms'] = _paymentTerms;
      payload['shops'] = _buildShopsPayload();
      final primary = (payload['shops'] as List).first as Map;
      payload['company_name'] =
          _company.text.trim().isNotEmpty
              ? _company.text.trim()
              : primary['shop_name'];
      payload['city'] = primary['city'];
      payload['province'] = primary['province'];
      payload['address'] = primary['address'];
      payload['location_pin'] = primary['location_pin'];
      if (isRetailer) {
        num? derivedShopSize;
        for (final shop in (payload['shops'] as List).cast<Map>()) {
          final n = shop['shop_size_sqft'];
          if (n is num) {
            derivedShopSize =
                derivedShopSize == null ? n : (n > derivedShopSize ? n : derivedShopSize);
          }
        }
        final classification =
            Map<String, dynamic>.from(payload['classification_inputs'] as Map);
        if (derivedShopSize != null) {
          classification['shop_size_sqft'] = derivedShopSize;
        }
        payload['classification_inputs'] = classification;
      }
    }

    if (_phoneVerifiedForCurrent && _phone_otp_token != null) {
      payload['phone_otp_verification_token'] = _phone_otp_token;
    }

    if (_usesOneId) {
      payload['grant_role'] = _grantRoleBadge;
    }

    payload.removeWhere((key, value) => value == null);

    try {
      final created = await widget.store.register_partner(payload);
      final partner = Partner(
        id: '${created['_id'] ?? created['partner_id'] ?? 'NEW'}',
        name:
            '${created['company_name'] ?? created['full_name'] ?? _name.text.trim()}',
        type: _type!,
        phone: _normalizedPhone(),
        email: _email.text.trim(),
        city: '${payload['city'] ?? _city ?? ''}',
        status: 'Onboarding',
        kycState: createKyc ? 'Application' : 'Not started',
        company: _company.text.trim(),
        ntn: isInstaller ? _cnic.text.trim() : _ntn.text.trim(),
        address: '${payload['address'] ?? _address.text.trim()}',
        latitude: _location?.latitude,
        longitude: _location?.longitude,
        raw: created,
      );
      setState(() {
        _createdPartner = partner;
        _phase = _OnboardPhase.success;
      });
    } on ApiException catch (error) {
      _message(error.message);
    } catch (error) {
      _message('$error');
    }
  }

  void _applyTaxToPayload(Map<String, dynamic> payload) {
    payload['tax_registration_type'] = _taxRegistrationType;
    if (_taxRegistrationType == 'NTN' && _ntn.text.trim().isNotEmpty) {
      payload['ntn_number'] = _ntn.text.trim();
    }
    if (_taxRegistrationType == 'FTN' && _ftn.text.trim().isNotEmpty) {
      payload['ftn_number'] = _ftn.text.trim();
    }
    if (_gst.text.trim().isNotEmpty) {
      payload['gst_number'] = _gst.text.trim();
    }
  }

  List<Map<String, dynamic>> _buildShopsPayload() {
    return [
      for (var i = 0; i < _shops.length; i++)
        () {
          final s = _shops[i];
          final pin = s.pin ?? _location;
          return <String, dynamic>{
            'shop_name': s.name.text.trim(),
            'country': 'Pakistan',
            'province': s.province,
            'region': s.province,
            'city': s.city,
            'address': s.address.text.trim(),
            if (!_isCorporate && s.format.isNotEmpty)
              'shop_format': s.format.toUpperCase(),
            if (!_isCorporate && s.sizeSqft.text.trim().isNotEmpty)
              'shop_size_sqft': num.tryParse(s.sizeSqft.text.trim()),
            if (pin != null)
              'location_pin': {
                'lat': pin.latitude,
                'lng': pin.longitude,
              },
            'company_banner_present': s.bannerChoice == 'installed',
            'wants_company_banner': s.bannerChoice == 'wants',
            'poc': {
              'fullname': s.pocName.text.trim(),
              if (s.pocDesignation.text.trim().isNotEmpty)
                'designation': s.pocDesignation.text.trim(),
              if (s.pocEmail.text.trim().isNotEmpty)
                'email': s.pocEmail.text.trim(),
              if (s.pocPhone.text.trim().isNotEmpty)
                'phone': s.pocPhone.text.trim(),
            },
            'is_primary': i == 0,
          };
        }(),
    ];
  }

  List<Map<String, dynamic>> _buildCoveragePayload() {
    return [
      for (final c in _coverages)
        if (c.city != null && c.city!.isNotEmpty)
          {
            'country_code': 'PK',
            'country': 'Pakistan',
            'province': c.province,
            'city': c.city,
            'coverage_scope': c.scope,
            if (c.scope == 'SPECIFIC_AREAS' &&
                c.areasText.text.trim().isNotEmpty)
              'specific_areas': c.areasText.text.trim(),
            if (c.estimatedRetailers.text.trim().isNotEmpty)
              'estimated_retailers':
                  num.tryParse(c.estimatedRetailers.text.trim()),
            'poc': {
              'fullname': c.pocName.text.trim(),
              if (c.pocDesignation.text.trim().isNotEmpty)
                'designation': c.pocDesignation.text.trim(),
              if (c.pocPhone.text.trim().isNotEmpty)
                'phone': c.pocPhone.text.trim(),
              if (c.pocEmail.text.trim().isNotEmpty)
                'email': c.pocEmail.text.trim(),
            },
          },
    ];
  }

  List<Map<String, dynamic>> _buildWarehousePayload() {
    return [
      for (var i = 0; i < _warehouses.length; i++)
        () {
          final w = _warehouses[i];
          final pin = w.pin ?? _location;
          return <String, dynamic>{
            'warehouse_name': w.name.text.trim().isEmpty
                ? 'Warehouse ${i + 1}'
                : w.name.text.trim(),
            'address': w.address.text.trim(),
            'country_code': 'PK',
            'country': 'Pakistan',
            'province': w.province,
            'region': w.province,
            'city': w.city,
            if (pin != null)
              'location_pin': {
                'lat': pin.latitude,
                'lng': pin.longitude,
              },
            if (w.capacity.text.trim().isNotEmpty)
              'storage_capacity': num.tryParse(w.capacity.text.trim()),
            'storage_capacity_unit': w.capacityUnit,
            if (w.staff.text.trim().isNotEmpty)
              'staff_count': num.tryParse(w.staff.text.trim()),
            'delivery_fleet': w.fleet,
            'is_primary': i == 0,
          };
        }(),
    ];
  }

  // ─── Lookup autofill helpers ──────────────────────────────────────────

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
      return '${match[key] ?? ''}'.trim();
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
    if (ntn.isNotEmpty) {
      _ntn.text = ntn;
      _taxRegistrationType = 'NTN';
    }
    if (gst.isNotEmpty) _gst.text = gst;
    if (ftn.isNotEmpty) {
      _ftn.text = ftn;
      if (_taxRegistrationType == 'NOT_REGISTERED') {
        _taxRegistrationType = 'FTN';
      }
    }
    if (address.isNotEmpty) {
      _address.text = address;
      if (_shops.isNotEmpty) _shops.first.address.text = address;
    }

    DateTime? dob;
    if (dobRaw.isNotEmpty) {
      dob = DateTime.tryParse(dobRaw);
      if (dob != null) _dobController.text = dobRaw;
    }

    String? gender;
    if (genderRaw == 'male' || genderRaw == 'm') {
      gender = 'Male';
    } else if (genderRaw == 'female' || genderRaw == 'f') {
      gender = 'Female';
    } else if (genderRaw == 'other' || genderRaw == 'o') {
      gender = 'Other';
    }

    LatLng? pin;
    final pinRaw = fill['location_pin'] ?? match['location_pin'];
    if (pinRaw is Map) {
      final lat = double.tryParse('${pinRaw['lat']}');
      final lng = double.tryParse('${pinRaw['lng']}');
      if (lat != null && lng != null) pin = LatLng(lat, lng);
    }

    setState(() {
      if (dob != null) _dateOfBirth = dob;
      if (gender != null) _gender = gender;
      if (province.isNotEmpty) {
        _province = province;
        _provinceField.text = province;
        if (_shops.isNotEmpty) _shops.first.setProvince(province);
      }
      if (city.isNotEmpty) {
        _city = city;
        _cityField.text = city;
        if (_shops.isNotEmpty) _shops.first.setCity(city);
      }
      if (pin != null) {
        _location = pin;
        _map_zoom = PakistanCitiesByProvince.city_zoom;
        if (_shops.isNotEmpty) _shops.first.pin = pin;
      }
    });

    if (province.isNotEmpty || city.isNotEmpty || pin != null) {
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

  String _phone_key(String phone) {
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    if (digits.startsWith('0') && digits.length >= 10) {
      return '92${digits.substring(1)}';
    }
    if (digits.startsWith('92')) return digits;
    return '92$digits';
  }

  String _normalizedPhone() {
    final digits = _phone.text.replaceAll(RegExp(r'\D'), '');
    if (digits.startsWith('0')) return '+92${digits.substring(1)}';
    if (digits.startsWith('92')) return '+$digits';
    return '+92$digits';
  }

  // ─── Phone OTP modal ──────────────────────────────────────────────────

  Future<void> _openPhoneVerifyModal() async {
    final phone = _phone.text.trim();
    if (phone.replaceAll(RegExp(r'\D'), '').length < 10) {
      _message('Enter a valid mobile number first.');
      return;
    }
    String? challengeId;
    final otpController = TextEditingController();
    var sending = false;
    var verifying = false;
    String? error;
    var cooldown = 0;
    Timer? cooldownTimer;
    var sheetClosed = false;

    void safeSetModal(StateSetter setModal, VoidCallback fn) {
      if (sheetClosed) return;
      setModal(fn);
    }

    // Return the verification token from the sheet — never setState the parent
    // while the modal route is still open (causes _dependents / attached asserts).
    final token = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModal) {
            Future<void> sendOtp() async {
              if (sending || cooldown > 0 || sheetClosed) return;
              safeSetModal(setModal, () {
                sending = true;
                error = null;
              });
              try {
                final data =
                    await widget.store.api.send_registration_phone_otp(
                  partner_type: _apiPartnerType,
                  phone: phone,
                  country_code: 'PK',
                );
                if (sheetClosed || !ctx.mounted) return;
                challengeId = '${data['challenge_id'] ?? ''}';
                final resend = int.tryParse('${data['resend_after_sec']}') ?? 60;
                safeSetModal(setModal, () {
                  sending = false;
                  cooldown = resend;
                });
                cooldownTimer?.cancel();
                cooldownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
                  if (sheetClosed || !ctx.mounted) {
                    cooldownTimer?.cancel();
                    return;
                  }
                  if (cooldown <= 1) {
                    cooldownTimer?.cancel();
                    safeSetModal(setModal, () => cooldown = 0);
                  } else {
                    safeSetModal(setModal, () => cooldown--);
                  }
                });
              } on ApiException catch (e) {
                if (sheetClosed || !ctx.mounted) return;
                safeSetModal(setModal, () {
                  sending = false;
                  error = e.message;
                });
              } catch (e) {
                if (sheetClosed || !ctx.mounted) return;
                safeSetModal(setModal, () {
                  sending = false;
                  error = '$e';
                });
              }
            }

            Future<void> verifyOtp() async {
              if (verifying ||
                  challengeId == null ||
                  challengeId!.isEmpty ||
                  sheetClosed) {
                return;
              }
              final otp = otpController.text.trim();
              if (!RegExp(r'^\d{4,8}$').hasMatch(otp)) {
                safeSetModal(setModal, () => error = 'Enter the 4–8 digit OTP.');
                return;
              }
              safeSetModal(setModal, () {
                verifying = true;
                error = null;
              });
              try {
                final data =
                    await widget.store.api.verify_registration_phone_otp(
                  partner_type: _apiPartnerType,
                  phone: phone,
                  otp: otp,
                  challenge_id: challengeId!,
                  country_code: 'PK',
                );
                final verifiedToken = '${data['verification_token'] ?? ''}';
                if (verifiedToken.isEmpty) {
                  if (sheetClosed || !ctx.mounted) return;
                  safeSetModal(setModal, () {
                    verifying = false;
                    error = 'Verification succeeded but no token returned.';
                  });
                  return;
                }
                cooldownTimer?.cancel();
                if (!ctx.mounted) return;
                // Pop first with the token; parent setState runs after the sheet closes.
                Navigator.of(ctx).pop(verifiedToken);
              } on ApiException catch (e) {
                if (sheetClosed || !ctx.mounted) return;
                safeSetModal(setModal, () {
                  verifying = false;
                  error = e.message;
                });
              } catch (e) {
                if (sheetClosed || !ctx.mounted) return;
                safeSetModal(setModal, () {
                  verifying = false;
                  error = '$e';
                });
              }
            }

            return Padding(
              padding: EdgeInsets.fromLTRB(
                20,
                8,
                20,
                20 + MediaQuery.viewInsetsOf(ctx).bottom,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Verify Phone',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'We will send an OTP to $phone',
                    style: TextStyle(color: Cx.textMuted(context), fontSize: 13),
                  ),
                  const SizedBox(height: 14),
                  OutlinedButton(
                    onPressed: sending || cooldown > 0 ? null : sendOtp,
                    child: Text(
                      sending
                          ? 'Sending…'
                          : (cooldown > 0
                              ? 'Resend in ${cooldown}s'
                              : (challengeId == null
                                  ? 'Send OTP'
                                  : 'Resend OTP')),
                    ),
                  ),
                  if (challengeId != null) ...[
                    const SizedBox(height: 12),
                    TextField(
                      controller: otpController,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(
                        labelText: 'OTP code',
                        hintText: '••••',
                      ),
                    ),
                    const SizedBox(height: 12),
                    PrimaryButton(
                      label: verifying ? 'Verifying…' : 'Verify',
                      icon: Icons.verified_outlined,
                      enabled: !verifying,
                      onPressed: verifyOtp,
                    ),
                  ],
                  if (error != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      error!,
                      style: const TextStyle(color: brandRed, fontSize: 12),
                    ),
                  ],
                  const SizedBox(height: 8),
                ],
              ),
            );
          },
        );
      },
    ).whenComplete(() {
      sheetClosed = true;
      cooldownTimer?.cancel();
      // Dispose after the route has finished tearing down its Text fields.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        otpController.dispose();
      });
    });

    if (!mounted) return;
    if (token != null && token.isNotEmpty) {
      setState(() {
        _phone_otp_token = token;
        _phone_otp_phone_key = _phone_key(phone);
      });
      _message('Phone verified.');
    }
  }

  // ─── Geo / map ────────────────────────────────────────────────────────

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final selected = await showDatePicker(
      context: context,
      initialDate: _dateOfBirth ?? DateTime(now.year - 25),
      firstDate: DateTime(1920),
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

  Future<void> _focus_map_on_place() async {
    final local =
        PakistanCitiesByProvince.map_view_for_place(_province, _city);
    if (local != null) _apply_map_view(local);

    _place_focus_timer?.cancel();
    final gen = ++_place_focus_gen;
    _place_focus_timer = Timer(const Duration(milliseconds: 280), () async {
      final refined =
          await PakistanCitiesByProvince.geocode_place(_province, _city);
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
      } catch (_) {}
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
        final height =
            MediaQuery.of(context).size.height * (searchable ? 0.72 : 0.55);
        return StatefulBuilder(
          builder: (context, setSheetState) {
            final filtered = query.trim().isEmpty
                ? options
                : options
                    .where(
                      (o) =>
                          o.toLowerCase().contains(query.trim().toLowerCase()),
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
                              ? Icon(Icons.check_circle, color: brandRed)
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
        final province =
            '${c['province'] ?? c['state'] ?? c['region'] ?? ''}'.trim();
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

  Future<String> _reverseGeocodeAddress(double lat, double lng) async {
    try {
      final uri = Uri.https('nominatim.openstreetmap.org', '/reverse', {
        'format': 'jsonv2',
        'lat': '$lat',
        'lon': '$lng',
        'zoom': '18',
        'addressdetails': '1',
      });
      final response = await http
          .get(
            uri,
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'ChargeXSalesMobile/1.0 (partner-onboarding)',
            },
          )
          .timeout(const Duration(seconds: 6));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        return '';
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! Map) return '';
      final display = '${decoded['display_name'] ?? ''}'.trim();
      if (display.isNotEmpty) return display;
      final address = decoded['address'];
      if (address is! Map) return '';
      final parts = <String>[
        for (final key in [
          'road',
          'neighbourhood',
          'suburb',
          'village',
          'town',
          'city',
          'state',
          'country',
        ])
          if ('${address[key] ?? ''}'.trim().isNotEmpty)
            '${address[key]}'.trim(),
      ];
      return parts.join(', ');
    } catch (_) {
      return '';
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
      final pin = LatLng(position.latitude, position.longitude);
      final address = await _reverseGeocodeAddress(pin.latitude, pin.longitude);
      if (!mounted) return;
      setState(() => _applyLocationPin(pin, address));
      _apply_map_view(
        PlaceMapView(
          lat: pin.latitude,
          lng: pin.longitude,
          zoom: PakistanCitiesByProvince.city_zoom,
        ),
      );
    } catch (error) {
      _message('Could not get device location: $error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _applyLocationPin(LatLng pin, String address) {
    _location = pin;
    if (_phase != _OnboardPhase.form) return;
    if (_addShopMode || (_hasShopsStep && _formStep == 2)) {
      final shop = _currentShop;
      shop.pin = pin;
      if (address.isNotEmpty) shop.address.text = address;
      return;
    }
    if (_isDistributor && _formStep == 3) {
      final wh = _currentWarehouse;
      wh.pin = pin;
      if (address.isNotEmpty) wh.address.text = address;
      return;
    }
    if (_isInstaller && _formStep == 2 && address.isNotEmpty) {
      _address.text = address;
      return;
    }
    if (_isEndUser && _formStep == 1 && address.isNotEmpty) {
      _address.text = address;
    }
  }

  String? _validateAllShops() {
    for (var i = 0; i < _shops.length; i++) {
      final s = _shops[i];
      final label = '$_siteLabel ${i + 1}';
      if (s.name.text.trim().isEmpty) {
        return '$label: name is required.';
      }
      if (s.pocName.text.trim().isEmpty) {
        return '$label: POC full name is required.';
      }
      if (s.province == null || s.province!.isEmpty) {
        return '$label: province is required.';
      }
      if (s.city == null || s.city!.isEmpty) {
        return '$label: city is required.';
      }
      if (s.address.text.trim().isEmpty) {
        return '$label: live address is required.';
      }
      if (s.pin == null && _location == null) {
        return '$label: drop a map pin or use current location.';
      }
    }
    return null;
  }

  String? _validateAllCoverages() {
    for (var i = 0; i < _coverages.length; i++) {
      final c = _coverages[i];
      final label = 'Coverage area ${i + 1}';
      if (c.province == null || c.province!.isEmpty) {
        return '$label: province is required.';
      }
      if (c.city == null || c.city!.isEmpty) {
        return '$label: city is required.';
      }
      if (c.pocName.text.trim().isEmpty) {
        return '$label: POC name is required.';
      }
    }
    return null;
  }

  String? _validateAllWarehouses() {
    for (var i = 0; i < _warehouses.length; i++) {
      final w = _warehouses[i];
      final label = 'Warehouse ${i + 1}';
      if (w.province == null || w.province!.isEmpty) {
        return '$label: province is required.';
      }
      if (w.city == null || w.city!.isEmpty) {
        return '$label: city is required.';
      }
      if (w.address.text.trim().isEmpty) {
        return '$label: address is required.';
      }
      if (w.pin == null && _location == null) {
        return '$label: drop a map pin or use current location.';
      }
    }
    return null;
  }

  Widget _sameTypeConflictCard() {
    final p = _sameTypeConflictPartner!;
    final name =
        '${p['company_name'] ?? p['full_name'] ?? p['fullname'] ?? 'Partner'}';
    final email = '${p['email'] ?? p['autofill']?['email'] ?? ''}';
    final phone = '${p['phone'] ?? p['autofill']?['phone'] ?? ''}';
    final canAddShop = (_isRetailer || _isCorporate) &&
        ('${p['partner_id'] ?? p['_id'] ?? ''}'.isNotEmpty);
    return OnboardSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            name,
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
          ),
          if (email.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(email, style: TextStyle(color: Cx.textMuted(context), fontSize: 12)),
          ],
          if (phone.isNotEmpty)
            Text(phone, style: TextStyle(color: Cx.textMuted(context), fontSize: 12)),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: _viewConflictPartner,
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(46),
                  ),
                  child: const Text('View profile'),
                ),
              ),
              if (canAddShop) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton(
                    onPressed: _busy ? null : _beginAddShopToExisting,
                    style: FilledButton.styleFrom(
                      backgroundColor: brandRed,
                      foregroundColor: Colors.white,
                      minimumSize: const Size.fromHeight(46),
                    ),
                    child: Text(_isCorporate ? 'Add office' : 'Add shop'),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  void _viewConflictPartner() {
    final raw = _sameTypeConflictPartner;
    if (raw == null) return;
    final merged = Map<String, dynamic>.from(raw);
    final id = '${merged['partner_id'] ?? merged['_id'] ?? ''}';
    if (id.isNotEmpty) merged['_id'] = id;
    final partner = Partner.from_api(merged);
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => PartnerDetailScreen(
          store: widget.store,
          partner: partner,
        ),
      ),
    );
  }

  void _beginAddShopToExisting() {
    if (!_isRetailer && !_isCorporate) return;
    final raw = _sameTypeConflictPartner;
    if (raw == null) return;
    final retailerId = '${raw['partner_id'] ?? raw['_id'] ?? ''}';
    if (retailerId.isEmpty) {
      _message('Cannot add a shop — existing partner id is missing.');
      return;
    }
    _lookup_advance_timer?.cancel();
    for (final s in _shops) {
      for (final c in s.controllers) {
        c.dispose();
      }
    }
    setState(() {
      _addShopMode = true;
      _addShopRetailerId = retailerId;
      _addShopRetailerLabel =
          '${raw['company_name'] ?? raw['full_name'] ?? raw['fullname'] ?? 'Partner'}';
      _shops = [_ShopDraft()];
      _activeShop = 0;
      _location = null;
      _phase = _OnboardPhase.form;
      _formStep = 2;
      _lookup_error = null;
    });
  }

  Future<void> _submitAddShop() async {
    final retailerId = _addShopRetailerId;
    if (retailerId == null || retailerId.isEmpty) {
      _message('Missing retailer id for add-shop.');
      return;
    }
    final shops = _buildShopsPayload();
    if (shops.isEmpty) {
      _message('Shop details are incomplete.');
      return;
    }
    try {
      await widget.store.api.add_retailer_shop(
        retailer_id: retailerId,
        shop: shops.first,
      );
      if (!mounted) return;
      _message('$_siteLabel saved to the partner.');
      Navigator.pop(context);
    } on ApiException catch (error) {
      _message(error.message);
    } catch (error) {
      _message('$error');
    }
  }

  Future<void> _openBusinessCategoryPicker() async {
    final draft = Set<String>.from(_businessCategories);
    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setSheet) {
            return SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      'Business categories',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
                    ),
                    const SizedBox(height: 8),
                    Flexible(
                      child: ListView(
                        shrinkWrap: true,
                        children: [
                          for (final o in _businessCategoryOpts)
                            CheckboxListTile(
                              value: draft.contains(o.key),
                              title: Text(o.label),
                              onChanged: (on) => setSheet(() {
                                if (on == true) {
                                  draft.add(o.key);
                                } else {
                                  draft.remove(o.key);
                                }
                              }),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: () => Navigator.pop(context, true),
                        style: FilledButton.styleFrom(
                          backgroundColor: brandRed,
                          foregroundColor: Colors.white,
                          minimumSize: const Size.fromHeight(46),
                        ),
                        child: const Text('Done'),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
    if (saved != true || !mounted) return;
    setState(() {
      _businessCategories
        ..clear()
        ..addAll(draft);
      _syncBusinessCategorySummary();
    });
  }

  void _syncBusinessCategorySummary() {
    final labels = _businessCategoryOpts
        .where((o) => _businessCategories.contains(o.key))
        .map((o) => o.label)
        .join(', ');
    _businessCategorySummary.text = labels;
  }

  Future<void> _pickShopPhoto(_ShopDraft shop, ImageSource source) async {
    try {
      final photo = await _imagePicker.pickImage(
        source: source,
        imageQuality: 85,
        maxWidth: 1800,
      );
      if (photo == null) return;
      if (await photo.length() > 5 * 1024 * 1024) {
        _message('${photo.name} is larger than 5 MB and was not added.');
        return;
      }
      if (!mounted) return;
      setState(() => shop.photos.add(photo));
    } catch (error) {
      _message('Could not select photo: $error');
    }
  }

  Future<void> _pickShopGallery(_ShopDraft shop) async {
    try {
      final photos = await _imagePicker.pickMultiImage(
        imageQuality: 85,
        maxWidth: 1800,
        limit: 5 - shop.photos.length,
      );
      for (final photo in photos) {
        if (shop.photos.length >= 5) break;
        if (await photo.length() > 5 * 1024 * 1024) {
          _message('${photo.name} is larger than 5 MB and was not added.');
          continue;
        }
        shop.photos.add(photo);
      }
      if (mounted) setState(() {});
    } catch (error) {
      _message('Could not open photo gallery: $error');
    }
  }

  void _message(String message) {
    if (!mounted) return;
    final lower = message.toLowerCase();
    final isError = lower.contains('required') ||
        lower.contains('could not') ||
        lower.contains('enter a valid') ||
        lower.contains('verify') ||
        lower.contains('choose ') ||
        lower.contains('select ') ||
        lower.contains('drop a pin') ||
        lower.contains('turn on') ||
        lower.contains('larger than') ||
        lower.contains('failed') ||
        lower.contains('conflict');
    if (isError) {
      CxToast.error(
        context,
        title: 'Check required fields',
        message: message,
      );
    } else {
      CxToast.success(context, message: message);
    }
  }
}

// ─── Draft models ─────────────────────────────────────────────────────────

class _ShopDraft {
  final name = TextEditingController();
  final sizeSqft = TextEditingController();
  final address = TextEditingController();
  final pocName = TextEditingController();
  final pocDesignation = TextEditingController();
  final pocEmail = TextEditingController();
  final pocPhone = TextEditingController();
  final provinceField = TextEditingController();
  final cityField = TextEditingController();
  final countryField = TextEditingController(text: 'Pakistan');
  String format = '';
  String? province;
  String? city;
  LatLng? pin;
  String bannerChoice = 'none';
  final List<XFile> photos = [];

  void setProvince(String? value) {
    province = value;
    provinceField.text = value ?? '';
  }

  void setCity(String? value) {
    city = value;
    cityField.text = value ?? '';
  }

  List<TextEditingController> get controllers => [
        name,
        sizeSqft,
        address,
        pocName,
        pocDesignation,
        pocEmail,
        pocPhone,
        provinceField,
        cityField,
        countryField,
      ];
}

class _CoverageDraft {
  final areasText = TextEditingController();
  final estimatedRetailers = TextEditingController();
  final pocName = TextEditingController();
  final pocDesignation = TextEditingController();
  final pocPhone = TextEditingController();
  final pocEmail = TextEditingController();
  final provinceField = TextEditingController();
  final cityField = TextEditingController();
  final countryField = TextEditingController(text: 'Pakistan');
  String? province;
  String? city;
  String scope = 'ENTIRE_CITY';

  void setProvince(String? value) {
    province = value;
    provinceField.text = value ?? '';
  }

  void setCity(String? value) {
    city = value;
    cityField.text = value ?? '';
  }

  List<TextEditingController> get controllers => [
        areasText,
        estimatedRetailers,
        pocName,
        pocDesignation,
        pocPhone,
        pocEmail,
        provinceField,
        cityField,
        countryField,
      ];
}

class _WarehouseDraft {
  final name = TextEditingController();
  final address = TextEditingController();
  final capacity = TextEditingController();
  final staff = TextEditingController();
  final provinceField = TextEditingController();
  final cityField = TextEditingController();
  String? province;
  String? city;
  LatLng? pin;
  String capacityUnit = 'BATTERY_UNITS';
  String fleet = 'OWNS_VEHICLES';

  void setProvince(String? value) {
    province = value;
    provinceField.text = value ?? '';
  }

  void setCity(String? value) {
    city = value;
    cityField.text = value ?? '';
  }

  List<TextEditingController> get controllers => [
        name,
        address,
        capacity,
        staff,
        provinceField,
        cityField,
      ];
}

// ─── Shared UI widgets ────────────────────────────────────────────────────

/// High-contrast pill chip for onboarding choices / multi-select.
class _OnboardPillChip extends StatelessWidget {
  const _OnboardPillChip({
    required this.label,
    required this.selected,
    required this.onSelected,
    this.compact = false,
  });

  final String label;
  final bool selected;
  final ValueChanged<bool> onSelected;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final dark = Cx.isDark(context);
    final idleFill = dark ? darkPanelElevated : Colors.white;
    final activeFill = dark
        ? brandRed.withValues(alpha: .22)
        : const Color(0xFFF8E4E1);
    final idleBorder = dark ? darkEdge : const Color(0xFFE4D5D2);
    final activeBorder = brandRed.withValues(alpha: dark ? .55 : .40);
    final labelColor = selected ? brandRed : Cx.text(context);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => onSelected(!selected),
        borderRadius: BorderRadius.circular(22),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOutCubic,
          padding: EdgeInsets.symmetric(
            horizontal: compact ? 12 : 14,
            vertical: compact ? 8 : 9,
          ),
          decoration: BoxDecoration(
            color: selected ? activeFill : idleFill,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(
              color: selected ? activeBorder : idleBorder,
            ),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: brandRed.withValues(alpha: dark ? .22 : .10),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ]
                : null,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (selected) ...[
                Icon(
                  Icons.check_rounded,
                  size: compact ? 14 : 15,
                  color: brandRed,
                ),
                SizedBox(width: compact ? 5 : 6),
              ],
              Text(
                label,
                style: TextStyle(
                  fontSize: compact ? 11.5 : 12.5,
                  fontWeight: FontWeight.w700,
                  color: labelColor,
                  letterSpacing: -0.1,
                ),
              ),
            ],
          ),
        ),
      ),
    );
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
  Widget build(BuildContext context) => OnboardCardShell(
        accent: brandRed,
        selected: selected,
        padding: 14,
        onTap: onTap,
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: selected
                    ? brandRed.withValues(alpha: .12)
                    : const Color(0xFFF3EDE9),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: selected ? brandRed : mutedInk, size: 22),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      color: ink,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
                  ),
                ],
              ),
            ),
            if (selected)
              const Icon(Icons.check_circle_rounded, color: brandRed),
          ],
        ),
      );
}

class _StepChips extends StatelessWidget {
  const _StepChips({required this.labels, required this.current});
  final List<String> labels;
  final int current;

  @override
  Widget build(BuildContext context) => Wrap(
        spacing: 6,
        runSpacing: 6,
        children: [
          for (var i = 0; i < labels.length; i++)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
              decoration: BoxDecoration(
                color: i == current
                    ? brandRed.withValues(alpha: .12)
                    : (i < current
                        ? const Color(0xFFE6F5ED)
                        : const Color(0xFFF3F4F6)),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: i == current
                      ? brandRed.withValues(alpha: .45)
                      : (i < current
                          ? const Color(0xFF9AD4B5)
                          : const Color(0xFFE1E4E9)),
                ),
              ),
              child: Text(
                '${i + 1}. ${labels[i]}',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: i == current
                      ? brandRed
                      : (i < current
                          ? const Color(0xFF23865A)
                          : mutedInk),
                ),
              ),
            ),
        ],
      );
}

class _SkyNotice extends StatelessWidget {
  const _SkyNotice(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: const Color(0xFFE8F4FC),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFB7D9F0)),
        ),
        child: Text(
          text,
          style: const TextStyle(
            color: Color(0xFF1B4F72),
            fontSize: 12.5,
            height: 1.45,
            fontWeight: FontWeight.w500,
          ),
        ),
      );
}

class _RoleBadge extends StatelessWidget {
  const _RoleBadge({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: const Color(0xFFF4F6F8),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color(0xFFD8DEE6)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.info_outline, size: 13, color: Color(0xFF6B7785)),
            const SizedBox(width: 5),
            Text(
              label,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.4,
                color: Color(0xFF3D4A57),
              ),
            ),
          ],
        ),
      );
}

class _LookupToastCard extends StatelessWidget {
  const _LookupToastCard({required this.message, required this.onDismiss});
  final String message;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFD8EADF)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 10,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: const Color(0xFFE6F5ED),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(Icons.verified_user_outlined,
                color: Color(0xFF23865A),
                size: 20,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('OneID Lookup',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    message,
                    style: const TextStyle(
                      color: Color(0xFF23865A),
                      fontSize: 13,
                      height: 1.4,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              onPressed: onDismiss,
              icon: Icon(Icons.close, size: 18, color: Cx.textMuted(context)),
              visualDensity: VisualDensity.compact,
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
                style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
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
