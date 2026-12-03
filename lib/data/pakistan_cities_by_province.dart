import 'dart:convert';

import 'package:http/http.dart' as http;

/// Map-focus helpers for Pakistan places.
///
/// City *names* for onboarding come from OneID geo API
/// (`/admin/sp/geo/countries/:id/cities`). This file only keeps:
/// - fallback province keys (OneID has no provinces endpoint)
/// - approximate lat/lng for instant map focus (same as sales portal web)
class PakistanCitiesByProvince {
  PakistanCitiesByProvince._();

  static const double province_zoom = 7;
  static const double city_zoom = 12;

  /// Fallback admin regions when OneID city records do not include province.
  static const List<String> provinces = [
    'Punjab',
    'Sindh',
    'KPK',
    'Balochistan',
    'AJK',
    'Gilgit-Baltistan',
    'ICT',
  ];

  /// Approximate province centers — same as web `PROVINCE_MAP_VIEW`.
  static const Map<String, PlaceMapView> province_map_view = {
    'Punjab': PlaceMapView(lat: 31.1704, lng: 72.7097, zoom: province_zoom),
    'Sindh': PlaceMapView(lat: 25.8943, lng: 68.5247, zoom: province_zoom),
    'KPK': PlaceMapView(lat: 34.1688, lng: 72.0479, zoom: province_zoom),
    'Balochistan': PlaceMapView(lat: 28.4907, lng: 65.0958, zoom: 6),
    'AJK': PlaceMapView(lat: 33.9259, lng: 73.7810, zoom: 8),
    'Gilgit-Baltistan': PlaceMapView(lat: 35.8021, lng: 74.9832, zoom: 7),
    'ICT': PlaceMapView(lat: 33.6844, lng: 73.0479, zoom: 11),
  };

  /// Approximate city centers — same as web `CITY_MAP_VIEW` [lat, lng].
  static const Map<String, List<double>> city_map_view = {
    'Lahore': [31.5204, 74.3587],
    'Faisalabad': [31.4504, 73.1350],
    'Rawalpindi': [33.5651, 73.0169],
    'Multan': [30.1575, 71.5249],
    'Gujranwala': [32.1660, 74.1950],
    'Sargodha': [32.0836, 72.6711],
    'Bahawalpur': [29.3544, 71.6911],
    'Sialkot': [32.4945, 74.5229],
    'Sheikhupura': [31.7167, 73.9850],
    'Rahim Yar Khan': [28.4212, 70.2989],
    'Jhang': [31.2781, 72.3317],
    'Gujrat': [32.5731, 74.0789],
    'Sahiwal': [30.6711, 73.1069],
    'Kasur': [31.1178, 74.4500],
    'Okara': [30.8081, 73.4458],
    'Mandi Bahauddin': [32.5861, 73.4917],
    'Hafizabad': [32.0678, 73.6856],
    'Khanewal': [30.3036, 71.9308],
    'Vehari': [30.0452, 72.3489],
    'Dera Ghazi Khan': [30.0561, 70.6348],
    'Muzaffargarh': [30.0703, 71.1933],
    'Bahawalnagar': [29.9989, 73.2528],
    'Pakpattan': [30.3410, 73.3866],
    'Toba Tek Singh': [30.9746, 72.4826],
    'Chiniot': [31.7200, 72.9789],
    'Jhelum': [32.9425, 73.7257],
    'Attock': [33.7667, 72.3600],
    'Chakwal': [32.9328, 72.8630],
    'Mianwali': [32.5839, 71.5436],
    'Bhakkar': [31.6253, 71.0655],
    'Khushab': [32.2967, 72.3525],
    'Lodhran': [29.5400, 71.6328],
    'Layyah': [30.9692, 70.9428],
    'Rajanpur': [29.1041, 70.3301],
    'Narowal': [32.1019, 74.8736],
    'Nankana Sahib': [31.4478, 73.6972],
    'Ahmedpur East': [29.1431, 71.2597],
    'Arifwala': [30.2940, 73.2446],
    'Burewala': [30.1667, 72.6500],
    'Chishtian': [29.8000, 72.8500],
    'Daska': [32.3333, 74.3500],
    'Gojra': [31.1493, 72.6866],
    'Haroonabad': [29.6111, 73.1389],
    'Hasilpur': [29.6967, 72.5542],
    'Jaranwala': [31.3333, 73.4194],
    'Kamoke': [31.9744, 74.2236],
    'Khanpur': [28.6453, 70.6567],
    'Kot Addu': [30.4692, 70.9667],
    'Muridke': [31.8025, 74.2556],
    'Murree': [33.9070, 73.3943],
    'Sadiqabad': [28.3072, 70.1302],
    'Taxila': [33.7463, 72.8397],
    'Wah Cantonment': [33.7715, 72.7511],
    'Wazirabad': [32.4432, 74.1200],
    'Karachi': [24.8607, 67.0011],
    'Hyderabad': [25.3960, 68.3578],
    'Sukkur': [27.7052, 68.8574],
    'Larkana': [27.5590, 68.2120],
    'Nawabshah': [26.2442, 68.4100],
    'Mirpur Khas': [25.5276, 69.0125],
    'Jacobabad': [28.2810, 68.4375],
    'Shikarpur': [27.9571, 68.6379],
    'Khairpur': [27.5295, 68.7592],
    'Dadu': [26.7319, 67.7763],
    'Thatta': [24.7474, 67.9106],
    'Badin': [24.6558, 68.8370],
    'Sanghar': [26.0466, 68.9492],
    'Ghotki': [28.0064, 69.3161],
    'Kashmore': [28.4432, 69.5836],
    'Shahdadkot': [27.8473, 67.9068],
    'Matiari': [25.5971, 68.4467],
    'Tando Allahyar': [25.4603, 68.7173],
    'Tando Muhammad Khan': [25.1230, 68.5367],
    'Umerkot': [25.3616, 69.7362],
    'Mithi': [24.7370, 69.7970],
    'Jamshoro': [25.4284, 68.2824],
    'Naushahro Feroze': [26.8401, 68.1227],
    'Sujawal': [24.6066, 68.0718],
    'Kotri': [25.3654, 68.3082],
    'Hala': [25.8146, 68.4217],
    'Tando Adam': [25.7637, 68.6608],
    'Kandhkot': [28.2436, 69.1800],
    'Rohri': [27.6947, 68.8944],
    'Qambar': [27.5875, 68.0000],
    'Peshawar': [34.0151, 71.5249],
    'Mardan': [34.1989, 72.0231],
    'Mingora': [34.7717, 72.3600],
    'Abbottabad': [34.1688, 73.2215],
    'Kohat': [33.5889, 71.4429],
    'Dera Ismail Khan': [31.8313, 70.9017],
    'Bannu': [32.9861, 70.6042],
    'Swabi': [34.1202, 72.4698],
    'Nowshera': [34.0153, 71.9747],
    'Charsadda': [34.1482, 71.7430],
    'Mansehra': [34.3302, 73.1968],
    'Haripur': [33.9946, 72.9348],
    'Battagram': [34.6774, 73.0233],
    'Timergara': [34.8281, 71.8443],
    'Chitral': [35.8518, 71.7864],
    'Karak': [33.1167, 71.0833],
    'Hangu': [33.5280, 71.0595],
    'Lakki Marwat': [32.6048, 70.9110],
    'Tank': [32.2171, 70.3834],
    'Buner': [34.3943, 72.6151],
    'Shangla': [34.8870, 72.7569],
    'Swat': [34.7750, 72.3625],
    'Lower Dir': [34.8460, 71.8740],
    'Upper Dir': [35.2060, 71.8750],
    'Quetta': [30.1798, 66.9750],
    'Gwadar': [25.1264, 62.3225],
    'Turbat': [26.0012, 63.0482],
    'Khuzdar': [27.8070, 66.6090],
    'Chaman': [30.9236, 66.4510],
    'Hub': [25.0615, 66.8880],
    'Sibi': [29.5430, 67.8773],
    'Zhob': [31.3411, 69.4487],
    'Loralai': [30.3705, 68.5978],
    'Dera Bugti': [29.0340, 69.1590],
    'Nushki': [29.5542, 66.0215],
    'Panjgur': [26.9718, 64.0955],
    'Mastung': [29.7997, 66.8472],
    'Pishin': [30.5803, 66.9961],
    'Lasbela': [26.2240, 66.3220],
    'Killa Abdullah': [30.7310, 66.6610],
    'Killa Saifullah': [31.1236, 68.3598],
    'Usta Muhammad': [28.1794, 68.0445],
    'Ziarat': [30.3828, 67.7258],
    'Muzaffarabad': [34.3597, 73.4711],
    'Mirpur': [33.1478, 73.7519],
    'Kotli': [33.5184, 73.9022],
    'Rawalakot': [33.8584, 73.7654],
    'Bhimber': [32.9750, 74.0789],
    'Bagh': [33.9811, 73.7761],
    'Pallandri': [33.7150, 73.6860],
    'Hattian Bala': [34.1692, 73.7431],
    'Neelum': [34.5890, 73.9070],
    'Haveli': [33.9370, 74.0460],
    'Gilgit': [35.9208, 74.3144],
    'Skardu': [35.2971, 75.6333],
    'Hunza': [36.3167, 74.6500],
    'Chilas': [35.4194, 74.0947],
    'Ghanche': [35.1667, 76.2500],
    'Ghizer': [36.1667, 73.8333],
    'Astore': [35.3667, 74.8500],
    'Nagar': [36.2667, 74.7167],
    'Shigar': [35.4230, 75.7380],
    'Kharmang': [35.0333, 76.1500],
    'Islamabad': [33.6844, 73.0479],
  };

  static const Map<String, String> _nominatim_province_name = {
    'Punjab': 'Punjab',
    'Sindh': 'Sindh',
    'KPK': 'Khyber Pakhtunkhwa',
    'Balochistan': 'Balochistan',
    'AJK': 'Azad Kashmir',
    'Gilgit-Baltistan': 'Gilgit-Baltistan',
    'ICT': 'Islamabad Capital Territory',
  };

  /// Instant local map focus — same logic as web `getMapViewForPlace`.
  static PlaceMapView? map_view_for_place(String? province, String? city) {
    final cityName = (city ?? '').trim();
    final provinceName = (province ?? '').trim();
    if (cityName.isNotEmpty) {
      final matchKey = city_map_view.keys.cast<String?>().firstWhere(
            (key) => key!.toLowerCase() == cityName.toLowerCase(),
            orElse: () => null,
          );
      if (matchKey != null) {
        final pair = city_map_view[matchKey]!;
        return PlaceMapView(lat: pair[0], lng: pair[1], zoom: city_zoom);
      }
      final provinceView = province_map_view[provinceName];
      if (provinceView != null) {
        return PlaceMapView(
          lat: provinceView.lat,
          lng: provinceView.lng,
          zoom: 10,
        );
      }
    }
    return province_map_view[provinceName];
  }

  /// Optional Nominatim refine — same as web `geocodePlace` (falls back to local).
  static Future<PlaceMapView?> geocode_place(
    String? province,
    String? city,
  ) async {
    final local = map_view_for_place(province, city);
    final cityName = (city ?? '').trim();
    final provinceName = (province ?? '').trim();
    final region = _nominatim_province_name[provinceName] ?? provinceName;
    final query = [cityName, region, 'Pakistan']
        .where((part) => part.isNotEmpty)
        .join(', ');
    if (query.isEmpty || query == 'Pakistan') return local;

    try {
      final uri = Uri.https('nominatim.openstreetmap.org', '/search', {
        'format': 'jsonv2',
        'q': query,
        'limit': '1',
        'countrycodes': 'pk',
      });
      final response = await http
          .get(
            uri,
            headers: {
              'Accept': 'application/json',
              // Nominatim usage policy requires a valid User-Agent.
              'User-Agent': 'ChargeXSalesMobile/1.0 (partner-onboarding)',
            },
          )
          .timeout(const Duration(seconds: 6));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        return local;
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! List || decoded.isEmpty) return local;
      final hit = decoded.first;
      if (hit is! Map) return local;
      final lat = double.tryParse('${hit['lat']}');
      final lng = double.tryParse('${hit['lon']}');
      if (lat == null || lng == null) return local;
      return PlaceMapView(
        lat: lat,
        lng: lng,
        zoom: cityName.isNotEmpty ? city_zoom : province_zoom,
      );
    } catch (_) {
      return local;
    }
  }

  /// Reverse-geocode lat/lng via Nominatim — same as web `LocationPinMap`.
  static Future<String> reverse_geocode(double lat, double lng) async {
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
      return _format_nominatim_address(Map<String, dynamic>.from(decoded));
    } catch (_) {
      return '';
    }
  }

  static String _format_nominatim_address(Map<String, dynamic> data) {
    final display = '${data['display_name'] ?? ''}'.trim();
    if (display.isNotEmpty) return display;
    final address = data['address'];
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
        if ('${address[key] ?? ''}'.trim().isNotEmpty) '${address[key]}'.trim(),
    ];
    return parts.join(', ');
  }
}

class PlaceMapView {
  const PlaceMapView({
    required this.lat,
    required this.lng,
    required this.zoom,
  });

  final double lat;
  final double lng;
  final double zoom;
}
