class MoneyFormatter {
  static String formatPaise(int paise) {
    final rupees = paise ~/ 100;
    final rem = (paise % 100).abs();
    final formattedRupees = _formatIndianGrouping(rupees);
    if (rem == 0) {
      return '₹$formattedRupees';
    }
    return '₹$formattedRupees.${rem.toString().padLeft(2, '0')}';
  }

  static String _formatIndianGrouping(int value) {
    final str = value.abs().toString();
    if (str.length <= 3) {
      return value < 0 ? '-$str' : str;
    }
    final lastThree = str.substring(str.length - 3);
    final rest = str.substring(0, str.length - 3);
    final buf = StringBuffer();
    for (int i = 0; i < rest.length; i++) {
      final remaining = rest.length - i;
      buf.write(rest[i]);
      if (remaining > 1 && remaining % 2 == 1) {
        buf.write(',');
      }
    }
    final combined = '${buf.toString()},$lastThree';
    return value < 0 ? '-$combined' : combined;
  }
}
