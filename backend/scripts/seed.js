import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import {
  ACCOUNT_STATUS,
  BOOKING_STATUS,
  EQUIPMENT_STATUS,
  EXPENSE_CATEGORIES,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  PRICING_UNITS,
  ROLES,
  UNIT_AVAILABILITY,
  VERIFICATION_STATUS,
} from '../src/constants/index.js';
import {
  Booking,
  EquipmentCategory,
  EquipmentListing,
  EquipmentUnit,
  Expense,
  FarmerField,
  FarmerProfile,
  FuelLog,
  MaintenanceRecord,
  Notification,
  OperatorProfile,
  OwnerProfile,
  Payment,
  User,
} from '../src/models/index.js';
import { HINDI_TEMPLATES } from '../src/services/notification.service.js';

const CATEGORIES = [
  {
    name: 'Tractor + Rotavator',
    slug: 'tractor-rotavator',
    description: 'High-HP tractors bundled with heavy-duty rotavators for tilling and land preparation.',
    icon: 'Tractor',
    sortOrder: 1,
    image: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Seed Drill',
    slug: 'seed-drill',
    description: 'Precision zero-till and multi-crop seed drills for uniform sowing across wheat and soybean fields.',
    icon: 'Sprout',
    sortOrder: 2,
    image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Combine Harvester',
    slug: 'combine-harvester',
    description: 'Self-propelled combine harvesters for rapid wheat, paddy, and soybean harvesting.',
    icon: 'Wheat',
    sortOrder: 3,
    image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Straw Reaper',
    slug: 'straw-reaper',
    description: 'Clean fodder-making straw reapers ideal for post-harvest residue management.',
    icon: 'Wind',
    sortOrder: 4,
    image: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Battery Sprayer',
    slug: 'battery-sprayer',
    description: 'Rechargeable knapsack and power sprayers for efficient pesticide and micronutrient application.',
    icon: 'SprayCan',
    sortOrder: 5,
    image: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Water Pump',
    slug: 'water-pump',
    description: 'Diesel and electric irrigation pumps for rapid field watering.',
    icon: 'Droplets',
    sortOrder: 6,
    image: 'https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Small Agricultural Tools',
    slug: 'small-agricultural-tools',
    description: 'Brush cutters, manual weeders, soil augers, and pruning kits on daily rental.',
    icon: 'Wrench',
    sortOrder: 7,
    image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=80',
  },
];

async function seed() {
  await connectDB();
  console.log('[SEED] Seeding Dharti Agri Rental database (Indore demo dataset)...');

  // 1. Seed categories
  const categoryMap = new Map();
  for (const cat of CATEGORIES) {
    const doc = await EquipmentCategory.findOneAndUpdate(
      { slug: cat.slug },
      { $set: cat },
      { upsert: true, new: true }
    );
    categoryMap.set(cat.slug, doc);
  }

  // 2. Seed Users (Super Admin, Demo Farmer, Approved Owner, Pending Owner, Operator)
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || 'ChangeMe@2026!';
  const demoPasswordHash = await bcrypt.hash('Demo@2026!', 10);
  const adminHash = await bcrypt.hash(adminPassword, 10);

  const adminUser = await User.findOneAndUpdate(
    { email: (process.env.ADMIN_SEED_EMAIL || 'admin@dhartiagrirental.in').toLowerCase() },
    {
      $setOnInsert: {
        name: 'Dharti Super Admin',
        phone: '9826000001',
        passwordHash: adminHash,
        role: ROLES.SUPER_ADMIN,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        roleSelected: true,
        profileCompleted: true,
      },
    },
    { upsert: true, new: true }
  );

  const farmerUser = await User.findOneAndUpdate(
    { email: 'ramesh.patel@demo.dharti.in' },
    {
      $setOnInsert: {
        name: 'Ramesh Patel (Demo Farmer)',
        phone: '9826012345',
        passwordHash: demoPasswordHash,
        role: ROLES.FARMER,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        roleSelected: true,
        profileCompleted: true,
      },
    },
    { upsert: true, new: true }
  );

  const ownerUser = await User.findOneAndUpdate(
    { email: 'malwa.rentals@demo.dharti.in' },
    {
      $setOnInsert: {
        name: 'Rajesh Sharma (Malwa Agri Rentals)',
        phone: '9826054321',
        passwordHash: demoPasswordHash,
        role: ROLES.OWNER,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        roleSelected: true,
        profileCompleted: true,
      },
    },
    { upsert: true, new: true }
  );

  const operatorUser = await User.findOneAndUpdate(
    { email: 'suresh.operator@demo.dharti.in' },
    {
      $setOnInsert: {
        name: 'Suresh Verma (Demo Operator)',
        phone: '9826099887',
        passwordHash: demoPasswordHash,
        role: ROLES.OPERATOR,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
        roleSelected: true,
        profileCompleted: true,
      },
    },
    { upsert: true, new: true }
  );

  // 3. Seed Profiles
  await FarmerProfile.findOneAndUpdate(
    { userId: farmerUser._id },
    {
      $setOnInsert: {
        userId: farmerUser._id,
        village: 'Depalpur',
        district: 'Indore',
        state: 'Madhya Pradesh',
        pincode: '453115',
        totalLandAreaAcres: 14.5,
        preferredCrops: ['Wheat', 'Soybean', 'Gram'],
        preferredLanguage: 'hi',
      },
    },
    { upsert: true }
  );

  await OwnerProfile.findOneAndUpdate(
    { userId: ownerUser._id },
    {
      $setOnInsert: {
        userId: ownerUser._id,
        businessDetails: {
          businessName: 'Malwa Agri Machinery Rentals',
          legalBusinessName: 'Malwa Agri Machinery LLP',
          businessType: 'LLP',
          description: 'Trusted agricultural machinery rental partner serving Indore, Sanwer, Depalpur, and Rau since 2018.',
          phone: '9826054321',
          email: 'malwa.rentals@demo.dharti.in',
        },
        address: {
          street: 'AB Road, Near Krishi Upaj Mandi',
          village: 'Sanwer',
          district: 'Indore',
          state: 'Madhya Pradesh',
          pincode: '453551',
          serviceRadiusKm: 45,
          location: { type: 'Point', coordinates: [75.8312, 22.9767] },
        },
        serviceAreas: ['Indore', 'Sanwer', 'Depalpur', 'Mhow', 'Rau'],
        verificationStatus: VERIFICATION_STATUS.APPROVED,
        verifiedAt: new Date(),
        verifiedBy: adminUser._id,
        onboardingStep: 6,
        termsAccepted: true,
      },
    },
    { upsert: true }
  );

  await OperatorProfile.findOneAndUpdate(
    { userId: operatorUser._id },
    {
      $setOnInsert: {
        userId: operatorUser._id,
        ownerId: ownerUser._id,
        mobileNumber: '9826099887',
        availabilityStatus: 'AVAILABLE',
        profileDetails: {
          licenseNumber: 'MP09-2019-004512',
          experienceYears: 7,
          specializations: ['Tractor + Rotavator', 'Combine Harvester'],
          village: 'Sanwer',
        },
      },
    },
    { upsert: true }
  );

  // 4. Farmer Field
  const field = await FarmerField.findOneAndUpdate(
    { farmerId: farmerUser._id, fieldName: 'North Soybean Plot' },
    {
      $setOnInsert: {
        farmerId: farmerUser._id,
        fieldName: 'North Soybean Plot',
        village: 'Depalpur',
        district: 'Indore',
        state: 'Madhya Pradesh',
        areaAcres: 6.5,
        cropType: 'Soybean',
        coordinates: { type: 'Point', coordinates: [75.5415, 22.8492] },
      },
    },
    { upsert: true, new: true }
  );

  // 5. Seed Equipment Listings + Physical Units (Indore demo pricing)
  const demoListings = [
    {
      slug: 'tractor-rotavator',
      name: 'Mahindra Arjun Novo 605 + 7ft Rotavator',
      brand: 'Mahindra',
      model: 'Arjun Novo 605 DI-i',
      manufacturingYear: 2023,
      horsepowerOrCapacity: '57 HP',
      description: 'Heavy-duty 57 HP 4WD tractor paired with a 7-foot Shaktiman rotavator. Ideal for deep soil preparation in black cotton soil across Indore district.',
      pricing: { amount: 1000, unit: PRICING_UNITS.HOUR, securityDeposit: 0, lateFeePerUnit: 250, deliveryCharge: 300 },
      operatorIncluded: true,
      dieselIncluded: true,
      deliveryAvailable: true,
      isFeatured: true,
      images: [
        {
          secureUrl: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=1000&q=80',
          publicId: 'demo/tractor-1',
          isPrimary: true,
          order: 0,
        },
      ],
      specs: { Engine: '4-Cylinder, 3531 cc', Drive: '4WD', Attachment: '7ft Rotavator' },
      unitCount: 3,
      codePrefix: 'IND-TR',
    },
    {
      slug: 'seed-drill',
      name: 'Shaktiman Zero-Till Multi-Crop Seed Drill',
      brand: 'Shaktiman',
      model: 'ZT-11 Tyne',
      manufacturingYear: 2022,
      horsepowerOrCapacity: '11 Tyne',
      description: 'Accurate line sowing with fertilizer placement for wheat, soybean, and gram crops. Reduces seed wastage and saves time.',
      pricing: { amount: 900, unit: PRICING_UNITS.ACRE, securityDeposit: 0, lateFeePerUnit: 200, deliveryCharge: 250 },
      operatorIncluded: true,
      dieselIncluded: false,
      deliveryAvailable: true,
      isFeatured: true,
      images: [
        {
          secureUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80',
          publicId: 'demo/seed-drill-1',
          isPrimary: true,
          order: 0,
        },
      ],
      specs: { Tynes: '11 Rows', Spacing: 'Adjustable 9-12 inch', Crops: 'Wheat, Soybean, Gram' },
      unitCount: 2,
      codePrefix: 'IND-SD',
    },
    {
      slug: 'combine-harvester',
      name: 'Kartar 4000 Multi-Crop Combine Harvester',
      brand: 'Kartar',
      model: '4000 Deluxe',
      manufacturingYear: 2024,
      horsepowerOrCapacity: '101 HP / 14ft Cutter',
      description: 'High-output combine harvester for rapid wheat and soybean harvesting with minimal grain loss and experienced operator.',
      pricing: { amount: 2000, unit: PRICING_UNITS.ACRE, securityDeposit: 0, lateFeePerUnit: 500, deliveryCharge: 0 },
      operatorIncluded: true,
      dieselIncluded: true,
      deliveryAvailable: false,
      isFeatured: true,
      images: [
        {
          secureUrl: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1000&q=80',
          publicId: 'demo/harvester-1',
          isPrimary: true,
          order: 0,
        },
      ],
      specs: { 'Cutter Bar': '14 ft', Engine: '101 HP Turbo', 'Grain Tank': '1.8 Ton' },
      unitCount: 1,
      codePrefix: 'IND-CH',
    },
    {
      slug: 'small-agricultural-tools',
      name: 'Field Care Small Tool Kit (Brush Cutter + Weeder)',
      brand: 'Stihl / Kisankraft',
      model: 'Combo Kit',
      manufacturingYear: 2023,
      horsepowerOrCapacity: '1.5 HP Petrol',
      description: 'Complete daily-rental small tools kit including brush cutter, manual weeder, and pruning shears. Refundable security deposit ₹1,000.',
      pricing: { amount: 300, unit: PRICING_UNITS.DAY, securityDeposit: 1000, lateFeePerUnit: 100, deliveryCharge: 100 },
      operatorIncluded: false,
      dieselIncluded: false,
      deliveryAvailable: true,
      isFeatured: false,
      images: [
        {
          secureUrl: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1000&q=80',
          publicId: 'demo/tools-1',
          isPrimary: true,
          order: 0,
        },
      ],
      specs: { Items: 'Brush Cutter, Weeder, Shears', Deposit: '₹1,000 refundable' },
      unitCount: 4,
      codePrefix: 'IND-TL',
    },
    {
      slug: 'battery-sprayer',
      name: 'Neptune 16L Dual-Motor Battery Sprayer',
      brand: 'Neptune',
      model: 'BS-16D',
      manufacturingYear: 2024,
      horsepowerOrCapacity: '16 Litres / 12V 12Ah',
      description: 'High-pressure rechargeable knapsack sprayer with brass nozzles for uniform crop spraying up to 6 hours per charge.',
      pricing: { amount: 250, unit: PRICING_UNITS.DAY, securityDeposit: 500, lateFeePerUnit: 80, deliveryCharge: 50 },
      operatorIncluded: false,
      dieselIncluded: false,
      deliveryAvailable: true,
      isFeatured: false,
      images: [
        {
          secureUrl: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1000&q=80',
          publicId: 'demo/sprayer-1',
          isPrimary: true,
          order: 0,
        },
      ],
      specs: { Tank: '16 Litres', Battery: '12V 12Ah Lithium', Runtime: '5–6 hours' },
      unitCount: 5,
      codePrefix: 'IND-BS',
    },
  ];

  const createdListings = [];
  for (const item of demoListings) {
    const category = categoryMap.get(item.slug);
    let listing = await EquipmentListing.findOne({ ownerId: ownerUser._id, name: item.name });
    if (!listing) {
      listing = await EquipmentListing.create({
        ownerId: ownerUser._id,
        categoryId: category._id,
        name: item.name,
        brand: item.brand,
        model: item.model,
        manufacturingYear: item.manufacturingYear,
        horsepowerOrCapacity: item.horsepowerOrCapacity,
        description: item.description,
        specifications: item.specs,
        images: item.images,
        pricing: item.pricing,
        location: {
          village: 'Sanwer',
          district: 'Indore',
          state: 'Madhya Pradesh',
          pincode: '453551',
          geo: { type: 'Point', coordinates: [75.8312, 22.9767] },
        },
        serviceAreas: ['Indore', 'Sanwer', 'Depalpur', 'Mhow'],
        operatorIncluded: item.operatorIncluded,
        dieselIncluded: item.dieselIncluded,
        deliveryAvailable: item.deliveryAvailable,
        rentalConditions: 'Please ensure clear field access. Damage deductions apply only after joint inspection.',
        isFeatured: item.isFeatured,
        status: EQUIPMENT_STATUS.APPROVED,
        approvedAt: new Date(),
        approvedBy: adminUser._id,
      });

      for (let i = 1; i <= item.unitCount; i++) {
        await EquipmentUnit.create({
          listingId: listing._id,
          ownerId: ownerUser._id,
          assetCode: `${item.codePrefix}-0${i}`,
          condition: 'EXCELLENT',
          availabilityStatus: UNIT_AVAILABILITY.AVAILABLE,
          currentEngineHours: 120 * i,
          currentLocation: { type: 'Point', coordinates: [75.8312, 22.9767] },
        });
      }
    }
    createdListings.push(listing);
  }

  // 6. Seed one sample active booking, payment, notification, maintenance, expense, fuel log
  const tractorListing = createdListings[0];
  const tractorUnit = await EquipmentUnit.findOne({ listingId: tractorListing._id });
  const existingBooking = await Booking.findOne({ bookingNumber: 'BK-DEMO-1001' });

  if (!existingBooking && tractorUnit) {
    const start = new Date();
    start.setHours(start.getHours() - 1);
    const end = new Date(start.getTime() + 5 * 60 * 60 * 1000);

    const booking = await Booking.create({
      bookingNumber: 'BK-DEMO-1001',
      farmerId: farmerUser._id,
      ownerId: ownerUser._id,
      equipmentId: tractorListing._id,
      equipmentUnitId: tractorUnit._id,
      operatorId: operatorUser._id,
      fieldId: field._id,
      startDate: start,
      endDate: end,
      returnDueAt: end,
      rentalUnit: PRICING_UNITS.HOUR,
      quantity: 5,
      deliveryRequested: true,
      pricingSnapshot: {
        unitPrice: 1000,
        baseAmount: 5000,
        deliveryCharge: 300,
        securityDeposit: 0,
        taxRatePercent: 0,
        taxAmount: 0,
        totalAmount: 5300,
      },
      bookingStatus: BOOKING_STATUS.IN_PROGRESS,
      paymentStatus: PAYMENT_STATUS.PAID,
      trackingActive: true,
      latestLocation: { lat: 22.8492, lng: 75.5415, accuracy: 12, recordedAt: new Date() },
      statusHistory: [
        { status: BOOKING_STATUS.PENDING_PAYMENT, note: 'Demo booking created' },
        { status: BOOKING_STATUS.CONFIRMED, note: 'Demo payment recorded' },
        { status: BOOKING_STATUS.ON_THE_WAY, note: 'Operator Suresh Verma dispatched' },
        { status: BOOKING_STATUS.IN_PROGRESS, note: 'Tilling started at North Soybean Plot' },
      ],
    });

    await Payment.create({
      bookingId: booking._id,
      farmerId: farmerUser._id,
      ownerId: ownerUser._id,
      provider: 'MANUAL_DEMO',
      amount: 5300,
      currency: 'INR',
      status: PAYMENT_STATUS.PAID,
      paidAt: new Date(),
      receiptNumber: 'RCPT-DEMO-1001',
      idempotencyKey: 'demo-seed-pay-1001',
    });

    await Notification.create({
      userId: farmerUser._id,
      title: 'Return Reminder: Mahindra Arjun Novo 605',
      message: 'Your demo booking BK-DEMO-1001 is scheduled to conclude shortly.',
      messageHi: HINDI_TEMPLATES.RETURN_REMINDER,
      type: NOTIFICATION_TYPES.RETURN_REMINDER,
      relatedBookingId: booking._id,
      idempotencyKey: 'demo-seed-notif-1001',
    });

    await FuelLog.create({
      bookingId: booking._id,
      equipmentUnitId: tractorUnit._id,
      ownerId: ownerUser._id,
      operatorId: operatorUser._id,
      litres: 18,
      pricePerLitre: 94,
      totalAmount: 1692,
      notes: 'Full tank top-up before Depalpur trip',
    });

    await Expense.create({
      ownerId: ownerUser._id,
      equipmentUnitId: tractorUnit._id,
      category: EXPENSE_CATEGORIES.MAINTENANCE,
      amount: 1200,
      description: 'Rotavator blade sharpening & greasing',
    });

    await MaintenanceRecord.create({
      equipmentUnitId: tractorUnit._id,
      ownerId: ownerUser._id,
      maintenanceType: 'SCHEDULED',
      description: '500-hour oil and hydraulic filter check',
      cost: 2400,
      engineHours: 500,
      status: 'SCHEDULED',
      nextServiceDueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    });
  }

  console.log('[SEED] Done!');
  console.log('  Super Admin : admin@dhartiagrirental.in / ' + adminPassword);
  console.log('  Demo Farmer : ramesh.patel@demo.dharti.in / Demo@2026!');
  console.log('  Demo Owner  : malwa.rentals@demo.dharti.in / Demo@2026!');
  console.log('  Demo Operator: suresh.operator@demo.dharti.in / Demo@2026!');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('[SEED] Failed:', err);
  process.exit(1);
});
