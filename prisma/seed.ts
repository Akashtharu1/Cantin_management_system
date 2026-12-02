import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function hashPw(plain: string) {
  return bcrypt.hash(plain, 10);
}

async function main() {
  console.log('🌱 Seeding BMSIT Canteen Database...');

  // ── 1. Users ──────────────────────────────────────────────────────────
  const student = await prisma.user.upsert({
    where: { email: '1by23is017@bmsit.in' },
    update: {},
    create: {
      fullName: 'Aarav Sharma',
      email: '1by23is017@bmsit.in',
      passwordHash: await hashPw('student123'),
      role: 'STUDENT',
      department: 'Computer Science & Engineering',
      phoneNumber: '+91 98450 12345',
    },
  });

  await prisma.user.upsert({
    where: { email: 'priyarao@bmsit.in' },
    update: {},
    create: {
      fullName: 'Dr. Priya Rao',
      email: 'priyarao@bmsit.in',
      passwordHash: await hashPw('faculty123'),
      role: 'FACULTY',
      department: 'Electronics & Communication',
      phoneNumber: '+91 94480 67890',
    },
  });

  await prisma.user.upsert({
    where: { email: 'chef.rajesh@bmsit.in' },
    update: {},
    create: {
      fullName: 'Chef Rajesh Kumar',
      email: 'chef.rajesh@bmsit.in',
      passwordHash: await hashPw('kitchen123'),
      role: 'KITCHEN',
      department: 'BMSIT Canteen Operations',
      phoneNumber: '+91 97310 55443',
    },
  });

  await prisma.user.upsert({
    where: { email: 'canteen.manager@bmsit.in' },
    update: {},
    create: {
      fullName: 'Suresh Hegde',
      email: 'canteen.manager@bmsit.in',
      passwordHash: await hashPw('admin123'),
      role: 'ADMIN',
      department: 'Campus Facilities & Services',
      phoneNumber: '+91 99000 88776',
    },
  });

  console.log('✅ Users seeded');

  // ── 2. Menu Items ─────────────────────────────────────────────────────
  const menuItems = [
    {
      name: 'Crispy Masala Dosa',
      description: 'Golden, paper-crisp fermented rice crepe stuffed with spiced mashed potato bhaji, served with fresh coconut chutney, tomato dip, and hot drumstick sambar.',
      price: 55,
      imageUrl: '/src/assets/images/masala_dosa_crisp_1794326148769.jpg',
      category: 'Breakfast' as const,
      foodType: 'VEG' as const,
      preparationTime: 7,
      stockQuantity: 80,
      isAvailable: true,
      isFeatured: true,
      rating: 4.9,
      mealWindow: 'BREAKFAST',
    },
    {
      name: 'Dum Paneer Biryani Pot',
      description: 'Slow-cooked royal long-grain basmati rice layered with malai paneer cubes, whole fragrant spices, saffron strands, and crispy fried onions, paired with mint boondi raita.',
      price: 110,
      imageUrl: '/src/assets/images/paneer_biryani_pot_1794326149224.jpg',
      category: 'Lunch' as const,
      foodType: 'VEG' as const,
      preparationTime: 12,
      stockQuantity: 45,
      isAvailable: true,
      isFeatured: true,
      rating: 4.8,
      mealWindow: 'LUNCH',
    },
    {
      name: 'Delhi Style Samosa Chaat',
      description: 'Two golden flaky samosas crushed and smothered in spicy Amritsari chole, chilled beaten sweet curd, zesty mint chutney, tangy tamarind drizzle, and crisp sev.',
      price: 45,
      imageUrl: '/src/assets/images/samosa_chaat_bowl_1794326149146.jpg',
      category: 'Snacks' as const,
      foodType: 'VEG' as const,
      preparationTime: 5,
      stockQuantity: 60,
      isAvailable: true,
      isFeatured: true,
      rating: 4.7,
      mealWindow: 'ALL_DAY',
    },
    {
      name: 'South Indian Filter Coffee',
      description: 'Authentic chicory-infused decoction frothed with hot creamy milk in traditional brass dabara set. The BMSIT morning booster.',
      price: 20,
      imageUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80',
      category: 'Beverages' as const,
      foodType: 'VEG' as const,
      preparationTime: 3,
      stockQuantity: 150,
      isAvailable: true,
      isFeatured: true,
      rating: 4.9,
      mealWindow: 'ALL_DAY',
    },
    {
      name: 'Steamed Idli & Crispy Vada Combo',
      description: 'Two cloud-soft steamed rice idlis and one golden crunchy medu vada served with piping hot homestyle vegetable sambar and freshly ground green chili coconut chutney.',
      price: 50,
      imageUrl: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&auto=format&fit=crop&q=80',
      category: 'Breakfast' as const,
      foodType: 'VEG' as const,
      preparationTime: 4,
      stockQuantity: 70,
      isAvailable: true,
      isFeatured: false,
      rating: 4.6,
      mealWindow: 'BREAKFAST',
    },
    {
      name: 'BMSIT Executive North Thali',
      description: 'Complete wholesome meal featuring 2 butter phulkas, Paneer Tikka Masala, Dal Tadka, Jeera Pulao, papad, fresh cucumber salad, pickle, and Gulab Jamun.',
      price: 130,
      imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=600&auto=format&fit=crop&q=80',
      category: 'Lunch' as const,
      foodType: 'VEG' as const,
      preparationTime: 10,
      stockQuantity: 50,
      isAvailable: true,
      isFeatured: true,
      rating: 4.8,
      mealWindow: 'LUNCH',
    },
    {
      name: 'Schezwan Veg Hakka Noodles',
      description: 'Wok-tossed noodles with shredded cabbage, bell peppers, carrots, spring onions, and a fiery homemade Schezwan chili garlic sauce.',
      price: 85,
      imageUrl: 'https://images.unsplash.com/photo-1612927601601-6638404737ce?w=600&auto=format&fit=crop&q=80',
      category: 'Lunch' as const,
      foodType: 'VEG' as const,
      preparationTime: 8,
      stockQuantity: 40,
      isAvailable: true,
      isFeatured: false,
      rating: 4.5,
      mealWindow: 'LUNCH',
    },
    {
      name: 'Crispy Veg Spring Rolls (4 pcs)',
      description: 'Crunchy golden pastry rolls packed with wok-tossed seasoned vegetables and glass noodles, served with sweet chili dip.',
      price: 60,
      imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
      category: 'Snacks' as const,
      foodType: 'VEG' as const,
      preparationTime: 6,
      stockQuantity: 55,
      isAvailable: true,
      isFeatured: false,
      rating: 4.6,
      mealWindow: 'ALL_DAY',
    },
    {
      name: 'Spiced Chicken Biryani Box',
      description: 'Tender marinated bone-in chicken thighs cooked in aromatic spices and seasoned basmati rice, accompanied by spicy salan gravy and onion raita.',
      price: 140,
      imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop&q=80',
      category: 'Lunch' as const,
      foodType: 'NON_VEG' as const,
      preparationTime: 12,
      stockQuantity: 35,
      isAvailable: true,
      isFeatured: true,
      rating: 4.9,
      mealWindow: 'LUNCH',
    },
    {
      name: 'Crispy Chicken Kathi Roll',
      description: 'Flaky layered Malabar parotta rolled with succulent spiced chicken chunks, crisp sliced red onions, green mint chutney, and chaat masala.',
      price: 90,
      imageUrl: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=600&auto=format&fit=crop&q=80',
      category: 'Snacks' as const,
      foodType: 'NON_VEG' as const,
      preparationTime: 8,
      stockQuantity: 30,
      isAvailable: true,
      isFeatured: false,
      rating: 4.7,
      mealWindow: 'ALL_DAY',
    },
    {
      name: 'Chilled Alphonso Mango Lassi',
      description: 'Rich, thick blended curd with real Ratnagiri Alphonso mango pulp, crushed cardamom, and slivered pistachios.',
      price: 45,
      imageUrl: 'https://images.unsplash.com/photo-1528498033373-3c6c08e93d79?w=600&auto=format&fit=crop&q=80',
      category: 'Beverages' as const,
      foodType: 'VEG' as const,
      preparationTime: 3,
      stockQuantity: 65,
      isAvailable: true,
      isFeatured: false,
      rating: 4.8,
      mealWindow: 'ALL_DAY',
    },
    {
      name: 'Cold Coffee with Ice Cream',
      description: 'Double shot espresso blended with chilled milk and chocolate syrup, crowned with a scoop of creamy vanilla ice cream.',
      price: 50,
      imageUrl: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=600&auto=format&fit=crop&q=80',
      category: 'Beverages' as const,
      foodType: 'VEG' as const,
      preparationTime: 4,
      stockQuantity: 80,
      isAvailable: true,
      isFeatured: false,
      rating: 4.7,
      mealWindow: 'ALL_DAY',
    },
  ];

  for (const item of menuItems) {
    // Use upsert-by-name to avoid duplicates on re-seed
    const existing = await prisma.menuItem.findFirst({ where: { name: item.name } });
    if (!existing) {
      await prisma.menuItem.create({ data: item });
    }
  }

  console.log('✅ Menu items seeded (12 items)');

  // ── 3. Pickup Slots ───────────────────────────────────────────────────
  const slotDefs = [
    { startTime: '11:45 AM', endTime: '12:00 PM', displayLabel: '11:45 AM – 12:00 PM', capacity: 30 },
    { startTime: '12:00 PM', endTime: '12:15 PM', displayLabel: '12:00 PM – 12:15 PM', capacity: 35 },
    { startTime: '12:15 PM', endTime: '12:30 PM', displayLabel: '12:15 PM – 12:30 PM', capacity: 35 },
    { startTime: '12:30 PM', endTime: '12:45 PM', displayLabel: '12:30 PM – 12:45 PM', capacity: 35 },
    { startTime: '12:45 PM', endTime: '01:00 PM', displayLabel: '12:45 PM – 01:00 PM', capacity: 30 },
    { startTime: '01:00 PM', endTime: '01:15 PM', displayLabel: '01:00 PM – 01:15 PM', capacity: 25 },
    { startTime: '01:15 PM', endTime: '01:30 PM', displayLabel: '01:15 PM – 01:30 PM', capacity: 25 },
  ];

  for (const slot of slotDefs) {
    const existing = await prisma.pickupSlot.findFirst({
      where: { displayLabel: slot.displayLabel },
    });
    if (!existing) {
      await prisma.pickupSlot.create({
        data: { ...slot, reservedCount: 0, isActive: true },
      });
    }
  }

  console.log('✅ Pickup slots seeded (7 slots)');
  console.log('\n🎉 Seeding complete!');
  console.log('   Demo logins (no password required):');
  console.log('   Student  → 1by23is017@bmsit.in  / student123');
  console.log('   Faculty  → priyarao@bmsit.in     / faculty123');
  console.log('   Kitchen  → chef.rajesh@bmsit.in  / kitchen123');
  console.log('   Admin    → canteen.manager@bmsit.in / admin123\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
