import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../../constants/partner_onboarding.dart';
import '../../data/pakistan_cities_by_province.dart';
import '../../models/api_response.dart';
import '../../models/partner.dart';
import '../../utils/pakistan_banking.dart';
import '../../viewmodels/sales_view_model.dart';
import '../../widgets/widgets.dart';
import 'onboarding_shared_widgets.dart';

class KycFormScreen extends StatefulWidget {
  const KycFormScreen({
    super.key,
    required this.store,
    required this.partner,
    this.kyc_id,
  });
  final SalesStore store;
  final Partner partner;
  /// KYC application id when opened from the KYC queue / after create.
  final String? kyc_id;

  @override
  State<KycFormScreen> createState() => _KycFormScreenState();
}

class _KycFormScreenState extends State<KycFormScreen> {
  final _cnic = TextEditingController();
  final _ntn = TextEditingController();
  final _strn = TextEditingController();
  final _business = TextEditingController();
  final _provinceField = TextEditingController();
  final _cityField = TextEditingController();
  final _territory = TextEditingController();
  final _bank = TextEditingController();
  final _account = TextEditingController();
  final _iban = TextEditingController();
  final _imagePicker = ImagePicker();
  final Map<String, String> _documents = {};
  final Map<String, String> _documentPaths = {};
  List<String> _documentTypes = const [
    'CNIC / National ID',
    'Trade License',
    'Shop / Business Photo',
  ];
  String _documentType = 'CNIC / National ID';
  String? _pendingDocumentName;
  String? _pendingDocumentPath;
  String? _kycId;
  String _state = '';
  bool _busy = false;
  bool _locked = false;
  int _step = 0;
  String _taxRegistrationType = 'NOT_REGISTERED';
  String? _province;
  String? _city;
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
        _api_cities_by_province[_province]?.isNotEmpty == true) {
      return _api_cities_by_province[_province]!;
    }
    return _api_city_names;
  }

  bool get _city_picker_enabled => !_loading_cities && _city_options.isNotEmpty;

  @override
  void initState() {
    super.initState();
    _kycId = widget.kyc_id;
    _state = widget.partner.kycState;
    _business.text = widget.partner.company;
    _city = widget.partner.city.isNotEmpty ? widget.partner.city : null;
    _cityField.text = widget.partner.city;
    final region = widget.partner.region;
    if (region.isNotEmpty) {
      _province = region;
      _provinceField.text = region;
    }
    _ntn.text = widget.partner.ntn;
    _cnic.addListener(_onCnicChanged);
    _iban.addListener(_onIbanChanged);
    _loadGeoCities();
    _loadExisting();
  }

  void _onCnicChanged() {
    final formatted = formatCnicInput(_cnic.text);
    if (formatted == _cnic.text) return;
    _cnic.value = TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }

  void _onIbanChanged() {
    final formatted = formatIbanInput(_iban.text);
    if (formatted == _iban.text) return;
    _iban.value = TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }

  Future<void> _loadExisting() async {
    try {
      final types = await widget.store.api.fetch_kyc_document_types();
      if (types.isNotEmpty && mounted) {
        final labels = types
            .map((t) => '${t['label'] ?? t['name'] ?? t['key'] ?? ''}')
            .where((e) => e.trim().isNotEmpty)
            .toList();
        if (labels.isNotEmpty) {
          setState(() {
            _documentTypes = labels;
            _documentType = labels.first;
          });
        }
      }
    } catch (_) {}

    final id = _kycId;
    if (id == null || id.isEmpty) return;
    try {
      final raw = await widget.store.api.fetch_kyc_application(id);
      final responses = raw['form_responses'];
      if (responses is Map) {
        _cnic.text = '${responses['cnic'] ?? responses['cnic_number'] ?? _cnic.text}';
        _ntn.text = '${responses['ntn'] ?? responses['ntn_number'] ?? _ntn.text}';
        _strn.text = '${responses['strn'] ?? _strn.text}';
        _business.text =
            '${responses['business_name'] ?? responses['registered_business_name'] ?? _business.text}';
        final city = '${responses['city'] ?? ''}'.trim();
        if (city.isNotEmpty) {
          _city = city;
          _cityField.text = city;
        }
        final province = '${responses['province'] ?? responses['region'] ?? ''}'.trim();
        if (province.isNotEmpty) {
          _province = province;
          _provinceField.text = province;
        }
        final taxType =
            '${responses['tax_registration_type'] ?? _taxRegistrationType}'.trim();
        if (taxType.isNotEmpty) _taxRegistrationType = taxType;
        final ftn = '${responses['ftn'] ?? responses['ftn_number'] ?? ''}'.trim();
        if (ftn.isNotEmpty && _ntn.text.trim().isEmpty) _ntn.text = ftn;
        _territory.text = '${responses['territory'] ?? responses['region'] ?? ''}';
        _bank.text = '${responses['bank_name'] ?? ''}';
        _account.text = '${responses['bank_account'] ?? responses['account_number'] ?? ''}';
        _iban.text = '${responses['iban'] ?? ''}';
      }
      final state = '${raw['state'] ?? raw['status'] ?? _state}';
      final docs = ((raw['documents'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e));
      if (!mounted) return;
      setState(() {
        _state = state.replaceAll('_', ' ');
        _locked = {'ACTIVE', 'APPROVED', 'REJECTED'}.contains(state.toUpperCase());
        for (final doc in docs) {
          final type = '${doc['document_type'] ?? doc['type'] ?? 'Document'}';
          final name = '${doc['file_name'] ?? doc['filename'] ?? type}';
          _documents[type] = name;
        }
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    for (final controller in [
      _cnic,
      _ntn,
      _strn,
      _business,
      _provinceField,
      _cityField,
      _territory,
      _bank,
      _account,
      _iban,
    ]) {
      controller.dispose();
    }
    _cnic.removeListener(_onCnicChanged);
    _iban.removeListener(_onIbanChanged);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: CxAppBar(
      title: 'KYC application',
      subtitle: widget.partner.name,
      actions: [
        if (_kycId != null &&
            _kycId!.isNotEmpty &&
            !_locked &&
            _state.toUpperCase().contains('SUBMIT'))
          CxOverflowMenu(
            tooltip: 'Actions',
            onSelected: (value) {
              if (value == 'approve') _transition('ACTIVE');
              if (value == 'reject') _transition('REJECTED');
            },
            items: const [
              CxMenuItem(
                value: 'approve',
                label: 'Approve',
                icon: Icons.check_circle_outline_rounded,
              ),
              CxMenuItem(
                value: 'reject',
                label: 'Reject',
                icon: Icons.cancel_outlined,
                destructive: true,
              ),
            ],
          ),
      ],
    ),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const LiveApiNotice(),
        const SizedBox(height: 16),
        OnboardSurfaceCard(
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
                style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
              ),
              const SizedBox(height: 9),
              StatusPill(_state.isEmpty ? widget.partner.kycState : _state),
              if (_locked) ...[
                const SizedBox(height: 8),
                Text('This application is locked and can no longer be edited.',
                  style: TextStyle(color: Cx.textMuted(context), fontSize: 12),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 17),
        OnboardStepIndicator(step: _step + 1),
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
                onPressed: _busy ? null : () => setState(() => _step--),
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
              label: _step == 2
                  ? (_busy ? 'Submitting…' : 'Submit KYC')
                  : 'Continue',
              enabled: !_busy && !_locked,
              onPressed: _continue,
              icon: _step == 2
                  ? Icons.cloud_upload_outlined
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
        keyboardType: TextInputType.number,
      ),
      const SizedBox(height: 4),
      CxSelectField<String>(
        label: 'Tax registration type *',
        value: _taxRegistrationType,
        items: [
          for (final o in taxRegistrationTypes)
            CxSelectOption(
              value: o.key,
              label: o.label,
              icon: Icons.receipt_long_outlined,
            ),
        ],
        onChanged: (value) {
          if (value == null) return;
          setState(() => _taxRegistrationType = value);
        },
      ),
      if (_taxRegistrationType == 'NTN')
        AppField(
          label: 'NTN number *',
          controller: _ntn,
          hint: 'Enter NTN',
          keyboardType: TextInputType.number,
        ),
      if (_taxRegistrationType == 'FTN')
        AppField(
          label: 'FTN number *',
          controller: _ntn,
          hint: 'Enter FTN',
          keyboardType: TextInputType.number,
        ),
      AppField(label: 'FBR STRN', controller: _strn),
      AppField(
        label: 'Registered business name *',
        controller: _business,
        hint: widget.partner.company,
      ),
      _kycGeoPickers(),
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
      AppField(
        label: 'IBAN *',
        controller: _iban,
        hint: 'PK00XXXX0000000000000000',
      ),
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
      Text('Use clear, readable files without blur or glare. The name and number must match the application.',
        style: TextStyle(color: Cx.textMuted(context), height: 1.45, fontSize: 12),
      ),
      const SizedBox(height: 17),
      OnboardSurfaceCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CxSelectField<String>(
              label: 'Document type *',
              value: _documentType,
              items: [
                for (final type in _documentTypes)
                  CxSelectOption(
                    value: type,
                    label: type,
                    icon: Icons.description_outlined,
                  ),
              ],
              onChanged: (value) {
                if (value != null) setState(() => _documentType = value);
              },
            ),
            const SizedBox(height: 8),
            Text(
              _documentType == 'CNIC / National ID'
                  ? 'Readable front/back image or PDF. Name and CNIC number must match.'
                  : 'Upload a clear image or PDF document. Maximum 25 MB.',
              style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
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
                    icon: Icon(Icons.attach_file_rounded),
                    label: const Text('Choose file'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: (_pendingDocumentName == null || _locked || _busy)
                    ? null
                    : _attachDocument,
                child: Text('Attach & upload'),
              ),
            ),
            if (_pendingDocumentName != null) ...[
              const SizedBox(height: 8),
              Text(
                'Selected: $_pendingDocumentName',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(color: Cx.textMuted(context), fontSize: 11),
              ),
            ],
          ],
        ),
      ),
      const SizedBox(height: 16),
      const SectionHeading('Documents'),
      const SizedBox(height: 7),
      if (_documents.isEmpty)
        const OnboardNoticeCard(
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
            trailing: _locked
                ? null
                : IconButton(
                    onPressed: () => setState(() {
                      _documents.remove(entry.key);
                      _documentPaths.remove(entry.key);
                    }),
                    icon: const Icon(Icons.close_rounded),
                  ),
          ),
      const SizedBox(height: 12),
      const OnboardNoticeCard(
        icon: Icons.cloud_done_outlined,
        text: 'Documents upload to the portal KYC record (Elephant Storage). At least one document is required before submit.',
      ),
    ],
  );

  Future<void> _continue() async {
    if (_locked) return;
    if (_step == 0) {
      if (!isValidCnic(_cnic.text)) {
        _message('Enter a valid 13-digit CNIC.');
        return;
      }
      if (_business.text.trim().isEmpty) {
        _message('Registered business name is required.');
        return;
      }
      if (_province == null || _province!.isEmpty) {
        _message('Province is required.');
        return;
      }
      if (_city == null || _city!.isEmpty) {
        _message('City is required.');
        return;
      }
      if (_taxRegistrationType == 'NTN') {
        if (_ntn.text.trim().isEmpty) {
          _message('NTN number is required.');
          return;
        }
        if (!isValidNtn(_ntn.text)) {
          _message('Enter a valid NTN (7–9 digits).');
          return;
        }
      }
      if (_taxRegistrationType == 'FTN' && _ntn.text.trim().isEmpty) {
        _message('FTN number is required.');
        return;
      }
    }
    if (_step == 1) {
      if (_bank.text.trim().isEmpty) {
        _message('Bank name is required.');
        return;
      }
      if (_iban.text.trim().isEmpty) {
        _message('IBAN is required.');
        return;
      }
      if (!isValidPkIban(_iban.text)) {
        _message('Enter a valid Pakistan IBAN (PK + 22 characters).');
        return;
      }
    }
    if (_step < 2) {
      setState(() => _step++);
      return;
    }
    if (_documents.isEmpty) {
      _message('Attach at least one supporting document before submitting.');
      return;
    }
    if (_kycId == null || _kycId!.isEmpty) {
      _message('No KYC application id. Start KYC from the Partners tab first.');
      return;
    }

    setState(() => _busy = true);
    try {
      await widget.store.submit_kyc_profile(
        kyc_id: _kycId!,
        form_responses: {
          'cnic': _cnic.text.trim(),
          'cnic_number': _cnic.text.trim(),
          'tax_registration_type': _taxRegistrationType,
          if (_taxRegistrationType == 'NTN') ...{
            'ntn': _ntn.text.trim(),
            'ntn_number': _ntn.text.trim(),
          },
          if (_taxRegistrationType == 'FTN') ...{
            'ftn': _ntn.text.trim(),
            'ftn_number': _ntn.text.trim(),
          },
          'strn': _strn.text.trim(),
          'business_name': _business.text.trim(),
          'registered_business_name': _business.text.trim(),
          'province': _province,
          'city': _city,
          'territory': _territory.text.trim(),
          'region': _territory.text.trim(),
          'bank_name': _bank.text.trim(),
          'bank_account': _account.text.trim(),
          'account_number': _account.text.trim(),
          'iban': formatIbanInput(_iban.text),
        },
      );
      if (widget.partner.kycState == 'Not started' ||
          widget.partner.id.isNotEmpty) {
        widget.store.updatePartnerKyc(widget.partner, 'Submitted');
      }
      if (!mounted) return;
      _message('KYC profile submitted to the portal.');
      Navigator.pop(context);
    } on ApiException catch (error) {
      _message(error.message);
    } catch (error) {
      _message('$error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _attachDocument() async {
    final name = _pendingDocumentName;
    final path = _pendingDocumentPath;
    if (name == null) return;
    if (_kycId == null || _kycId!.isEmpty) {
      setState(() {
        _documents[_documentType] = name;
        if (path != null) _documentPaths[_documentType] = path;
        _pendingDocumentName = null;
        _pendingDocumentPath = null;
      });
      _message('Document queued. It will upload once a KYC id is available.');
      return;
    }
    if (path == null || path.isEmpty) {
      _message('Could not read the selected file path.');
      return;
    }
    setState(() => _busy = true);
    try {
      await widget.store.api.upload_kyc_document(
        kyc_id: _kycId!,
        document_type: _documentType,
        file_path: path,
        file_name: name,
      );
      if (!mounted) return;
      setState(() {
        _documents[_documentType] = name;
        _documentPaths[_documentType] = path;
        _pendingDocumentName = null;
        _pendingDocumentPath = null;
      });
      _message('Document uploaded.');
    } on ApiException catch (error) {
      _message(error.message);
    } catch (error) {
      _message('$error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _transition(String newState) async {
    if (_kycId == null || _kycId!.isEmpty) return;
    final notesController = TextEditingController();
    final notes = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(newState == 'ACTIVE' ? 'Approve KYC' : 'Reject KYC'),
        content: TextField(
          controller: notesController,
          decoration: const InputDecoration(
            labelText: 'Notes *',
            hintText: 'Required review notes',
          ),
          maxLines: 3,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, notesController.text.trim()),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    notesController.dispose();
    if (notes == null) return;
    if (notes.isEmpty) {
      _message('Notes are required for KYC transitions.');
      return;
    }
    setState(() => _busy = true);
    try {
      await widget.store.transition_kyc_state(
        kyc_id: _kycId!,
        new_state: newState,
        notes: notes,
        rejection_reason: newState == 'REJECTED' ? notes : null,
      );
      if (!mounted) return;
      _message(newState == 'ACTIVE' ? 'KYC approved.' : 'KYC rejected.');
      Navigator.pop(context);
    } on ApiException catch (error) {
      _message(error.message);
    } catch (error) {
      _message('$error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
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
      setState(() {
        _pendingDocumentName = file.name;
        _pendingDocumentPath = file.path;
      });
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
      if (mounted) {
        setState(() {
          _pendingDocumentName = image.name;
          _pendingDocumentPath = image.path;
        });
      }
    } catch (error) {
      _message('Could not capture document: $error');
    }
  }

  Widget _kycGeoPickers() => Column(
        children: [
          AppField(
            label: 'Province *',
            controller: _provinceField,
            readOnly: true,
            hint: 'Select province',
            suffix: const Icon(Icons.arrow_drop_down),
            onTap: () async {
              final selected = await _pickStringOption(
                title: 'Select province',
                options: _provinceList,
                selected: _province,
              );
              if (selected == null) return;
              setState(() {
                _province = selected;
                _provinceField.text = selected;
                _city = null;
                _cityField.clear();
              });
            },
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
            hint: _loading_cities
                ? 'Loading cities…'
                : (_city_options.isEmpty
                    ? 'Select province first'
                    : 'Tap to select city'),
            suffix: const Icon(Icons.arrow_drop_down),
            onTap: _city_picker_enabled
                ? () async {
                    final options = _province != null &&
                            (_api_cities_by_province[_province]?.isNotEmpty ??
                                false)
                        ? _api_cities_by_province[_province]!
                        : _city_options;
                    final selected = await _pickStringOption(
                      title: 'Select city',
                      options: options,
                      selected: _city,
                      searchable: true,
                    );
                    if (selected == null) return;
                    setState(() {
                      _city = selected;
                      _cityField.text = selected;
                    });
                  }
                : (_loading_cities ? null : _loadGeoCities),
          ),
        ],
      );

  Future<void> _loadGeoCities() async {
    if (_loading_cities) return;
    setState(() => _loading_cities = true);
    try {
      var countryId = _pakistan_country_id ?? '';
      if (countryId.isEmpty) {
        final countries = await widget.store.api.fetch_geo_countries();
        for (final c in countries) {
          final iso = '${c['iso_code'] ?? c['iso'] ?? ''}'.toUpperCase();
          final name = '${c['country_name'] ?? c['name'] ?? ''}'.toLowerCase();
          if (iso == 'PK' || name.contains('pakistan')) {
            countryId = '${c['country_id'] ?? c['id'] ?? ''}';
            break;
          }
        }
        _pakistan_country_id = countryId.isEmpty ? null : countryId;
      }
      if (countryId.isEmpty) return;
      final cities = await widget.store.api.fetch_geo_cities(countryId);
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
      if (!mounted) return;
      setState(() {
        _api_city_names = names.toList()
          ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()));
        _api_provinces = byProvince.keys.toList()
          ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()));
        _api_cities_by_province = {
          for (final e in byProvince.entries)
            e.key: (e.value.toList()
              ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()))),
        };
      });
    } catch (_) {
      // Fallback provinces remain via PakistanCitiesByProvince.provinces.
    } finally {
      if (mounted) setState(() => _loading_cities = false);
    }
  }

  Future<String?> _pickStringOption({
    required String title,
    required List<String> options,
    String? selected,
    bool searchable = false,
  }) {
  final query = TextEditingController();
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    builder: (context) {
      return StatefulBuilder(
        builder: (context, setSheet) {
          final filtered = searchable
              ? options
                  .where((o) => o
                      .toLowerCase()
                      .contains(query.text.trim().toLowerCase()))
                  .toList()
              : options;
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 17,
                    ),
                  ),
                  if (searchable) ...[
                    const SizedBox(height: 10),
                    TextField(
                      controller: query,
                      decoration: const InputDecoration(
                        hintText: 'Search…',
                        prefixIcon: Icon(Icons.search),
                      ),
                      onChanged: (_) => setSheet(() {}),
                    ),
                  ],
                  const SizedBox(height: 8),
                  Flexible(
                    child: ListView.builder(
                      shrinkWrap: true,
                      itemCount: filtered.length,
                      itemBuilder: (context, index) {
                        final value = filtered[index];
                        final isSelected = value == selected;
                        return ListTile(
                          title: Text(value),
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
            ),
          );
        },
      );
    },
  ).whenComplete(query.dispose);
  }

  void _message(String text) {
    if (!mounted) return;
    final lower = text.toLowerCase();
    final isError = lower.contains('could not') ||
        lower.contains('required') ||
        lower.contains('must be') ||
        lower.contains('failed') ||
        lower.contains('complete ') ||
        lower.contains('attach ') ||
        lower.contains('no kyc') ||
        lower.contains('notes are');
    if (isError) {
      CxToast.error(
        context,
        title: 'Check required fields',
        message: text,
      );
    } else {
      CxToast.success(context, message: text);
    }
  }
}
