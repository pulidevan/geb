import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:geb_mobile/config/geb_config.dart';
import 'package:geb_mobile/data/repositories/account_repository.dart';
import 'package:geb_mobile/data/repositories/cart_repository.dart';
import 'package:geb_mobile/data/repositories/catalog_repository.dart';
import 'package:geb_mobile/data/repositories/concierge_repository.dart';
import 'package:geb_mobile/data/services/local_storage_service.dart';
import 'package:geb_mobile/data/services/medusa_api_service.dart';
import 'package:geb_mobile/main.dart';
import 'package:geb_mobile/ui/core/geb_theme.dart';
import 'package:geb_mobile/ui/features/account/view_models/account_view_model.dart';
import 'package:geb_mobile/ui/features/cart/view_models/cart_view_model.dart';
import 'package:geb_mobile/ui/features/concierge/view_models/concierge_view_model.dart';
import 'package:geb_mobile/ui/features/home/view_models/catalog_view_model.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class _FakeMedusaHttpClient extends http.BaseClient {
  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    final path = request.url.path;
    Map<String, Object?> payload = <String, Object?>{};

    if (path == '/store/regions') {
      payload = <String, Object?>{
        'regions': <Map<String, Object?>>[
          <String, Object?>{
            'id': 'reg_india',
            'currency_code': 'inr',
            'metadata': <String, Object?>{
              'free_shipping_threshold': 999,
              'shipping_rate': 79,
              'cod_fee': 49,
            },
          },
        ],
      };
    } else if (path == '/store/products') {
      payload = <String, Object?>{
        'products': <Map<String, Object?>>[
          <String, Object?>{
            'id': 'prod_monsoon',
            'handle': 'monsoon-acid-wash-tee',
            'title': 'Monsoon Acid Wash Tee',
            'description': 'Hand-washed 260 GSM oversized tee.',
            'categories': <Map<String, Object?>>[
              <String, Object?>{
                'name': 'Oversized Tees',
                'handle': 'oversized-tees',
              },
            ],
            'metadata': <String, Object?>{
              'fit': 'Oversized',
              'fabric': '100% cotton, acid washed',
              'gsm': 260,
              'mrp': 1799,
              'badge': 'Drop 12',
              'collections': 'new-drops',
              'colours': 'Brown:#5C4033,Ash:#8A8780,Navy:#22314F',
              'design_story': 'Inspired by Mumbai monsoon walls.',
              'wash_care': 'Machine wash cold inside out.',
            },
            'variants': <Map<String, Object?>>[
              <String, Object?>{
                'id': 'var_bro_l',
                'sku': 'GEB-MAWT-BRO-L',
                'inventory_quantity': 24,
                'calculated_price': <String, Object?>{
                  'calculated_amount': 1199,
                },
                'metadata': <String, Object?>{'mrp': 1799},
                'options': <Map<String, Object?>>[
                  <String, Object?>{
                    'value': 'L',
                    'option': <String, Object?>{'title': 'Size'},
                  },
                  <String, Object?>{
                    'value': 'Brown',
                    'option': <String, Object?>{'title': 'Colour'},
                  },
                ],
              },
              <String, Object?>{
                'id': 'var_ash_l',
                'sku': 'GEB-MAWT-ASH-L',
                'inventory_quantity': 18,
                'calculated_price': <String, Object?>{
                  'calculated_amount': 1199,
                },
                'metadata': <String, Object?>{'mrp': 1799},
                'options': <Map<String, Object?>>[
                  <String, Object?>{
                    'value': 'L',
                    'option': <String, Object?>{'title': 'Size'},
                  },
                  <String, Object?>{
                    'value': 'Ash',
                    'option': <String, Object?>{'title': 'Colour'},
                  },
                ],
              },
            ],
          },
        ],
      };
    } else if (path == '/store/review-summaries') {
      payload = <String, Object?>{'summaries': <String, Object?>{}};
    } else if (path.startsWith('/store/products-reviews/')) {
      payload = <String, Object?>{'reviews': <Object?>[]};
    } else if (path == '/store/ai/concierge') {
      payload = <String, Object?>{
        'reply': 'At 5\'10" 74kg, go with size L in the Brown Monsoon Acid Wash Tee (48" chest) for the boxy streetwear drape.',
        'recommendedProducts': <Map<String, Object?>>[
          <String, Object?>{
            'handle': 'monsoon-acid-wash-tee',
            'title': 'Monsoon Acid Wash Tee',
            'fit': 'Oversized',
            'gsm': 260,
            'price': 1199,
            'mrp': 1799,
            'colour': 'Brown',
            'swatchHex': '#5C4033',
          },
        ],
        'followUps': <String>['Pair with cargos'],
        'model': 'anthropic/claude-sonnet-5.5',
        'mode': 'live',
      };
    }

    final bytes = utf8.encode(jsonEncode(payload));
    return http.StreamedResponse(
      Stream<List<int>>.value(bytes),
      200,
      headers: <String, String>{'content-type': 'application/json'},
    );
  }
}

void main() {
  setUp(() {
    GebTypography.useNetworkFonts = false;
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  test('INR formatter, PIN code lookup, and Brown lookbook resolution', () {
    expect(GebConfig.formatInr(899), '₹899');
    expect(GebConfig.formatInr(1199), '₹1,199');
    expect(GebConfig.formatInr(184320), '₹1,84,320');

    final blr = GebConfig.lookupPincode('560038');
    expect(blr.serviceable, isTrue);
    expect(blr.city, 'Bengaluru');
    expect(blr.state, 'Karnataka');
    expect(blr.codAvailable, isTrue);

    final brownLooks = GebConfig.lookbookFor(
      'monsoon-acid-wash-tee',
      colour: 'Brown',
    );
    expect(
      brownLooks.first.url,
      contains('monsoon-acid-wash-tee-brown-0.webp'),
    );

    final ashLooks = GebConfig.lookbookFor(
      'monsoon-acid-wash-tee',
      colour: 'Ash',
    );
    expect(ashLooks.first.url, contains('monsoon-acid-wash-tee-ash-0.webp'));
  });

  testWidgets(
    'Renders Home hero, Monsoon Acid Wash Tee Brown spotlight, PDP swatches, and Claude AI Stylist',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(412, 915);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = MedusaApiService(httpClient: _FakeMedusaHttpClient());
      final storage = LocalStorageService();
      final catalogRepo = CatalogRepository(api: api, storage: storage);
      final cartRepo = CartRepository(
        api: api,
        storage: storage,
        catalogRepository: catalogRepo,
      );
      final conciergeRepo = ConciergeRepository(api: api, storage: storage);
      final accountRepo = AccountRepository(api: api, storage: storage);

      final catalogVm = CatalogViewModel(repository: catalogRepo);
      final cartVm = CartViewModel(repository: cartRepo);
      final conciergeVm = ConciergeViewModel(repository: conciergeRepo);
      final accountVm = AccountViewModel(repository: accountRepo);

      await catalogVm.initialize();

      await tester.pumpWidget(
        GebAndroidApp(
          catalogViewModel: catalogVm,
          cartViewModel: cartVm,
          conciergeViewModel: conciergeVm,
          accountViewModel: accountVm,
        ),
      );
      await tester.pump(const Duration(milliseconds: 350));

      expect(find.textContaining('LOUD CLOTHES'), findsOneWidget);
      await tester.ensureVisible(find.text('NEW · BROWN ACID WASH'));
      await tester.pump();
      expect(find.text('NEW · BROWN ACID WASH'), findsOneWidget);

      // Open Monsoon Acid Wash Tee PDP from spotlight banner
      await tester.tap(find.text('NEW · BROWN ACID WASH'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      final pdpScrollable = find
          .descendant(
            of: find.byType(Scaffold).last,
            matching: find.byType(Scrollable),
          )
          .first;

      await tester.scrollUntilVisible(
        find.text('COLOUR: Brown'),
        180,
        scrollable: pdpScrollable,
      );
      expect(find.text('COLOUR: Brown'), findsOneWidget);
      expect(find.byKey(const Key('swatch_Ash')), findsOneWidget);

      // Switch swatch to Ash
      await tester.ensureVisible(find.byKey(const Key('swatch_Ash')));
      await tester.pump();
      await tester.tap(find.byKey(const Key('swatch_Ash')));
      await tester.pump();
      expect(find.text('COLOUR: Ash'), findsOneWidget);

      // Tap "Ask Claude AI Stylist" from PDP
      await tester.scrollUntilVisible(
        find.byKey(const Key('pdp_ask_ai_stylist')),
        180,
        scrollable: pdpScrollable,
      );
      final askFinder = find.byKey(const Key('pdp_ask_ai_stylist'));
      await tester.ensureVisible(askFinder);
      await tester.pump();
      await tester.tap(askFinder);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 700));

      expect(
        find.textContaining('STYLING: Monsoon Acid Wash Tee'),
        findsOneWidget,
      );

      // Send sizing prompt to Claude AI Stylist
      await tester.enterText(
        find.byKey(const Key('concierge_input')),
        'What size fits 5\'10" 74kg?',
      );
      await tester.tap(find.byKey(const Key('concierge_send_btn')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.textContaining('48" chest'), findsOneWidget);
    },
  );
}
