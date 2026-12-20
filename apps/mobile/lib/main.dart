import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'data/repositories/account_repository.dart';
import 'data/repositories/cart_repository.dart';
import 'data/repositories/catalog_repository.dart';
import 'data/repositories/concierge_repository.dart';
import 'data/services/local_storage_service.dart';
import 'data/services/medusa_api_service.dart';
import 'ui/core/geb_theme.dart';
import 'ui/features/account/view_models/account_view_model.dart';
import 'ui/features/cart/view_models/cart_view_model.dart';
import 'ui/features/concierge/view_models/concierge_view_model.dart';
import 'ui/features/home/view_models/catalog_view_model.dart';
import 'ui/features/shell/views/app_shell_view.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
    ),
  );

  final api = MedusaApiService();
  final storage = LocalStorageService();

  final catalogRepository = CatalogRepository(api: api, storage: storage);
  final cartRepository = CartRepository(
    api: api,
    storage: storage,
    catalogRepository: catalogRepository,
  );
  final conciergeRepository = ConciergeRepository(api: api, storage: storage);
  final accountRepository = AccountRepository(api: api, storage: storage);

  final catalogVm = CatalogViewModel(repository: catalogRepository);
  final cartVm = CartViewModel(repository: cartRepository);
  final conciergeVm = ConciergeViewModel(repository: conciergeRepository);
  final accountVm = AccountViewModel(repository: accountRepository);

  catalogVm.initialize();
  cartVm.initialize();
  accountVm.initialize();

  runApp(
    GebAndroidApp(
      catalogViewModel: catalogVm,
      cartViewModel: cartVm,
      conciergeViewModel: conciergeVm,
      accountViewModel: accountVm,
    ),
  );
}

class GebAndroidApp extends StatelessWidget {
  const GebAndroidApp({
    super.key,
    required this.catalogViewModel,
    required this.cartViewModel,
    required this.conciergeViewModel,
    required this.accountViewModel,
  });

  final CatalogViewModel catalogViewModel;
  final CartViewModel cartViewModel;
  final ConciergeViewModel conciergeViewModel;
  final AccountViewModel accountViewModel;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'GEB',
      debugShowCheckedModeBanner: false,
      theme: buildGebTheme(),
      home: AppShellView(
        catalogViewModel: catalogViewModel,
        cartViewModel: cartViewModel,
        conciergeViewModel: conciergeViewModel,
        accountViewModel: accountViewModel,
      ),
    );
  }
}
