// The road network the Config console manages: Country → Governorates → Streets → Branch streets.
// Every street and branch street carries a speed limit for heavy vehicles (km/h).
// Stored flat ({ id, parent, level, … }) so adding, editing and removing a node is a single lookup.

export const ROAD_LEVELS = {
  country: { label: 'Country', plural: 'countries', child: 'gov' },
  gov: { label: 'Governorate', plural: 'governorates', child: 'street' },
  street: { label: 'Street', plural: 'streets', child: 'branch' },
  branch: { label: 'Branch street', plural: 'branch streets', child: null },
}

export const STREET_KINDS = {
  highway: { label: 'Highway', ar: 'طريق سريع', limit: 80 },
  main: { label: 'Main street', ar: 'شارع رئيسي', limit: 60 },
  local: { label: 'Local street', ar: 'شارع محلي', limit: 40 },
}

export const ROAD_LIMIT_MIN = 20
export const ROAD_LIMIT_MAX = 120

// [governorate EN, governorate AR, [[street EN, street AR, kind, limit, [[branch EN, branch AR, limit], …]], …]]
const EGYPT = [
  ['Cairo', 'القاهرة', [
    ['Cairo Ring Road', 'الطريق الدائري', 'highway', 80, [['Autostrad Road', 'طريق الأوتوستراد', 70], ['Maadi entrance', 'مدخل المعادي', 50]]],
    ['Salah Salem Road', 'طريق صلاح سالم', 'main', 60, [['El Khalifa El Maamoun Street', 'شارع الخليفة المأمون', 50], ['Youssef Abbas Street', 'شارع يوسف عباس', 50]]],
    ['Ramses Street', 'شارع رمسيس', 'main', 60, [['El Galaa Street', 'شارع الجلاء', 50], ['Ghamra Street', 'شارع غمرة', 40]]],
    ['El Nasr Road', 'طريق النصر', 'main', 60, [['Abbas El Akkad Street', 'شارع عباس العقاد', 50], ['Makram Ebeid Street', 'شارع مكرم عبيد', 50]]],
  ]],
  ['Giza', 'الجيزة', [
    ['Cairo–Alexandria Desert Road', 'طريق القاهرة الإسكندرية الصحراوي', 'highway', 80, [['26th of July Corridor', 'محور 26 يوليو', 70], ['Sheikh Zayed entrance', 'مدخل الشيخ زايد', 50]]],
    ['Haram Street', 'شارع الهرم', 'main', 60, [['Faisal Street', 'شارع فيصل', 50], ['El Mariouteya Street', 'شارع المريوطية', 40]]],
    ['Arab League Street', 'شارع جامعة الدول العربية', 'main', 60, [['Shehab Street', 'شارع شهاب', 40], ['Lebanon Street', 'شارع لبنان', 50]]],
  ]],
  ['Alexandria', 'الإسكندرية', [
    ['International Coastal Road', 'الطريق الساحلي الدولي', 'highway', 80, [['El Bitash Street', 'شارع البيطاش', 50]]],
    ['Corniche Road', 'طريق الكورنيش', 'main', 60, [['Port Said Street', 'شارع بورسعيد', 50], ['Khaled Ibn El Walid Street', 'شارع خالد بن الوليد', 40]]],
    ['Mahmoudiya Axis', 'محور المحمودية', 'main', 70, [['Moharram Bek Street', 'شارع محرم بك', 40]]],
  ]],
  ['Qalyubia', 'القليوبية', [
    ['Cairo–Benha Agricultural Road', 'الطريق الزراعي القاهرة بنها', 'highway', 70, [['Qalyub Station Street', 'شارع محطة قليوب', 40]]],
    ['Regional Ring Road', 'الطريق الدائري الإقليمي', 'highway', 80, [['Obour Industrial Road', 'طريق العبور الصناعي', 60]]],
  ]],
  ['Sharqia', 'الشرقية', [
    ['Belbeis Desert Road', 'طريق بلبيس الصحراوي', 'highway', 80, [['10th of Ramadan Industrial Road', 'طريق العاشر من رمضان الصناعي', 60]]],
    ['Saad Zaghloul Street', 'شارع سعد زغلول', 'main', 50, [['El Montazah Street', 'شارع المنتزه', 40]]],
  ]],
  ['Dakahlia', 'الدقهلية', [
    ['Mansoura–Damietta Road', 'طريق المنصورة دمياط', 'highway', 80, [['Talkha Bridge approach', 'مدخل كوبري طلخا', 40]]],
    ['El Gomhoureya Street', 'شارع الجمهورية', 'main', 50, [['El Mashaya Street', 'شارع المشاية', 40]]],
  ]],
  ['Gharbia', 'الغربية', [
    ['Cairo–Alexandria Agricultural Road', 'الطريق الزراعي القاهرة الإسكندرية', 'highway', 80, [['Tanta Ring Road', 'الطريق الدائري بطنطا', 60]]],
    ['El Bahr Street', 'شارع البحر', 'main', 50, [['Saeed Street', 'شارع سعيد', 40]]],
  ]],
  ['Monufia', 'المنوفية', [
    ['Shebin El Kom–Cairo Road', 'طريق شبين الكوم القاهرة', 'highway', 70, [['El Bagour Road', 'طريق الباجور', 60]]],
    ['Gamal Abdel Nasser Street', 'شارع جمال عبد الناصر', 'main', 50, [['El Geish Street', 'شارع الجيش', 40]]],
  ]],
  ['Beheira', 'البحيرة', [
    ['Damanhour–Alexandria Road', 'طريق دمنهور الإسكندرية', 'highway', 80, [['Kafr El Dawar entrance', 'مدخل كفر الدوار', 50]]],
    ['Abdel Salam El Shazly Street', 'شارع عبد السلام الشاذلي', 'main', 50, [['Taha Hussein Street', 'شارع طه حسين', 40]]],
  ]],
  ['Kafr El Sheikh', 'كفر الشيخ', [
    ['Baltim Coastal Road', 'طريق بلطيم الساحلي', 'highway', 80, [['Baltim Beach Road', 'طريق شاطئ بلطيم', 50]]],
    ['El Geish Street', 'شارع الجيش', 'main', 50, [['El Bahr Street', 'شارع البحر', 40]]],
  ]],
  ['Damietta', 'دمياط', [
    ['Damietta–Port Said Road', 'طريق دمياط بورسعيد', 'highway', 80, [['Damietta Port Road', 'طريق ميناء دمياط', 60]]],
    ['Nile Corniche', 'كورنيش النيل', 'main', 50, [['El Galaa Street', 'شارع الجلاء', 40]]],
  ]],
  ['Port Said', 'بورسعيد', [
    ['Port Said–Ismailia Road', 'طريق بورسعيد الإسماعيلية', 'highway', 80, [['East Port Said Road', 'طريق شرق بورسعيد', 60]]],
    ['Mohamed Ali Street', 'شارع محمد علي', 'main', 50, [['El Gomhoureya Street', 'شارع الجمهورية', 40]]],
  ]],
  ['Ismailia', 'الإسماعيلية', [
    ['Cairo–Ismailia Desert Road', 'طريق القاهرة الإسماعيلية الصحراوي', 'highway', 80, [['Ismailia Ring Road', 'الطريق الدائري بالإسماعيلية', 60]]],
    ['Sultan Hussein Street', 'شارع السلطان حسين', 'main', 50, [['El Thalathini Street', 'شارع الثلاثيني', 50]]],
  ]],
  ['Suez', 'السويس', [
    ['Cairo–Suez Road', 'طريق القاهرة السويس', 'highway', 80, [['Ain Sokhna Road', 'طريق العين السخنة', 80]]],
    ['El Geish Street', 'شارع الجيش', 'main', 50, [['Port Tawfik Road', 'طريق بور توفيق', 40]]],
  ]],
  ['North Sinai', 'شمال سيناء', [
    ['El Arish–Qantara Road', 'طريق العريش القنطرة', 'highway', 80, [['Bir El Abd entrance', 'مدخل بئر العبد', 50]]],
    ['23rd of July Street', 'شارع 23 يوليو', 'main', 50, [['El Bahr Street', 'شارع البحر', 40]]],
  ]],
  ['South Sinai', 'جنوب سيناء', [
    ['Sharm El Sheikh–Dahab Road', 'طريق شرم الشيخ دهب', 'highway', 80, [['Nabq Road', 'طريق نبق', 60]]],
    ['Peace Road', 'طريق السلام', 'main', 60, [['Naama Bay Road', 'طريق خليج نعمة', 40]]],
  ]],
  ['Red Sea', 'البحر الأحمر', [
    ['Hurghada–Safaga Road', 'طريق الغردقة سفاجا', 'highway', 80, [['Safaga Port Road', 'طريق ميناء سفاجا', 60]]],
    ['El Nasr Street', 'شارع النصر', 'main', 50, [['Sheraton Street', 'شارع الشيراتون', 40]]],
  ]],
  ['Matrouh', 'مطروح', [
    ['International Coastal Road', 'الطريق الساحلي الدولي', 'highway', 80, [['El Alamein Road', 'طريق العلمين', 60]]],
    ['Alexandria Street', 'شارع الإسكندرية', 'main', 50, [['Matrouh Corniche', 'كورنيش مطروح', 40]]],
  ]],
  ['New Valley', 'الوادي الجديد', [
    ['Kharga–Asyut Road', 'طريق الخارجة أسيوط', 'highway', 80, [['Kharga–Dakhla Road', 'طريق الخارجة الداخلة', 80]]],
    ['Gamal Abdel Nasser Street', 'شارع جمال عبد الناصر', 'main', 50, [['El Basatin Street', 'شارع البساتين', 40]]],
  ]],
  ['Faiyum', 'الفيوم', [
    ['Cairo–Faiyum Desert Road', 'طريق القاهرة الفيوم الصحراوي', 'highway', 80, [['Faiyum Ring Road', 'الطريق الدائري بالفيوم', 60]]],
    ['El Horreya Street', 'شارع الحرية', 'main', 50, [['El Sawaqi Street', 'شارع السواقي', 40]]],
  ]],
  ['Beni Suef', 'بني سويف', [
    ['Western Desert Road', 'الطريق الصحراوي الغربي', 'highway', 80, [['New Beni Suef Road', 'طريق بني سويف الجديدة', 60]]],
    ['Abdel Salam Aref Street', 'شارع عبد السلام عارف', 'main', 50, [['Saad Zaghloul Street', 'شارع سعد زغلول', 40]]],
  ]],
  ['Minya', 'المنيا', [
    ['Cairo–Aswan Agricultural Road', 'الطريق الزراعي القاهرة أسوان', 'highway', 70, [['Minya Corniche', 'كورنيش المنيا', 50]]],
    ['Taha Hussein Street', 'شارع طه حسين', 'main', 50, [['El Hussein Street', 'شارع الحسين', 40]]],
  ]],
  ['Asyut', 'أسيوط', [
    ['Asyut Western Desert Road', 'طريق أسيوط الغربي', 'highway', 80, [['Asyut Airport Road', 'طريق مطار أسيوط', 60]]],
    ['El Gomhoureya Street', 'شارع الجمهورية', 'main', 50, [['Yousry Ragheb Street', 'شارع يسري راغب', 40]]],
  ]],
  ['Sohag', 'سوهاج', [
    ['Sohag–Red Sea Road', 'طريق سوهاج البحر الأحمر', 'highway', 80, [['New Sohag Road', 'طريق سوهاج الجديدة', 60]]],
    ['El Gomhoureya Street', 'شارع الجمهورية', 'main', 50, [['Sohag Corniche', 'كورنيش سوهاج', 40]]],
  ]],
  ['Qena', 'قنا', [
    ['Qena–Safaga Road', 'طريق قنا سفاجا', 'highway', 80, [['Qena Ring Road', 'الطريق الدائري بقنا', 60]]],
    ['Saad Zaghloul Street', 'شارع سعد زغلول', 'main', 50, [['El Mahatta Street', 'شارع المحطة', 40]]],
  ]],
  ['Luxor', 'الأقصر', [
    ['Luxor–Aswan Road', 'طريق الأقصر أسوان', 'highway', 80, [['Luxor Airport Road', 'طريق مطار الأقصر', 60]]],
    ['Television Street', 'شارع التلفزيون', 'main', 50, [['Khaled Ibn El Walid Street', 'شارع خالد بن الوليد', 40]]],
  ]],
  ['Aswan', 'أسوان', [
    ['Aswan–Abu Simbel Road', 'طريق أسوان أبو سمبل', 'highway', 80, [['High Dam Road', 'طريق السد العالي', 60]]],
    ['Nile Corniche', 'كورنيش النيل', 'main', 50, [['El Souq Street', 'شارع السوق', 30]]],
  ]],
]

export function buildRoads() {
  const rows = [{ id: 'EG', parent: null, level: 'country', name: 'Egypt', nameAr: 'مصر' }]
  EGYPT.forEach(([gEn, gAr, streets], gi) => {
    const gid = `EG-${String(gi + 1).padStart(2, '0')}`
    rows.push({ id: gid, parent: 'EG', level: 'gov', name: gEn, nameAr: gAr })
    streets.forEach(([sEn, sAr, kind, limit, branches], si) => {
      const sid = `${gid}-S${si + 1}`
      rows.push({ id: sid, parent: gid, level: 'street', name: sEn, nameAr: sAr, kind, limit })
      branches.forEach(([bEn, bAr, bLimit], bi) => rows.push({ id: `${sid}-B${bi + 1}`, parent: sid, level: 'branch', name: bEn, nameAr: bAr, limit: bLimit }))
    })
  })
  return rows
}
