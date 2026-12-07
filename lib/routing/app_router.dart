import 'package:material_ui/material_ui.dart';

import '../models/partner.dart';
import '../models/sales_order.dart';
import '../viewmodels/sales_view_model.dart';
import '../views/deliveries/deliveries_screen.dart';
import '../views/leads/leads_screen.dart';
import '../views/onboarding/kyc_form_screen.dart';
import '../views/onboarding/onboarding_screen.dart';
import '../views/orders/create_order_screen.dart';
import '../views/orders/order_detail_screen.dart';
import '../views/partners/partner_detail_screen.dart';

/// Centralized navigation helpers for feature screens.
class AppRouter {
  AppRouter._();

  static Future<T?> open_onboarding<T extends Object?>(
    BuildContext context,
    SalesStore store,
  ) {
    return Navigator.of(context).push<T>(
      MaterialPageRoute(builder: (_) => OnboardingScreen(store: store)),
    );
  }

  static Future<T?> open_create_order<T extends Object?>(
    BuildContext context,
    SalesStore store,
  ) {
    return Navigator.of(context).push<T>(
      MaterialPageRoute(builder: (_) => CreateOrderScreen(store: store)),
    );
  }

  static Future<T?> open_order_detail<T extends Object?>(
    BuildContext context, {
    required SalesStore store,
    required SalesOrder order,
  }) {
    return Navigator.of(context).push<T>(
      MaterialPageRoute(
        builder: (_) => OrderDetailScreen(store: store, order: order),
      ),
    );
  }

  static Future<T?> open_partner_detail<T extends Object?>(
    BuildContext context, {
    required SalesStore store,
    required Partner partner,
  }) {
    return Navigator.of(context).push<T>(
      MaterialPageRoute(
        builder: (_) => PartnerDetailScreen(store: store, partner: partner),
      ),
    );
  }

  static Future<T?> open_kyc_form<T extends Object?>(
    BuildContext context, {
    required SalesStore store,
    required Partner partner,
    String? kyc_id,
  }) {
    return Navigator.of(context).push<T>(
      MaterialPageRoute(
        builder: (_) => KycFormScreen(
          store: store,
          partner: partner,
          kyc_id: kyc_id,
        ),
      ),
    );
  }

  static Future<T?> open_leads<T extends Object?>(
    BuildContext context,
    SalesStore store,
  ) {
    return Navigator.of(context).push<T>(
      MaterialPageRoute(builder: (_) => LeadsScreen(store: store)),
    );
  }

  static Future<T?> open_deliveries<T extends Object?>(
    BuildContext context,
    SalesStore store,
  ) {
    return Navigator.of(context).push<T>(
      MaterialPageRoute(builder: (_) => DeliveriesScreen(store: store)),
    );
  }
}
