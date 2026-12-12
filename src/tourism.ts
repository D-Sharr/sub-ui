export type Attraction = {
  rank: number
  title: string
  location: string
  category: string
  image: string
  rating: number
  reviews: number
  description: string
}

export const attractions: Attraction[] = [
  {
    rank: 1,
    title: 'Bagan Temples',
    location: 'Bagan, Mandalay Region',
    category: 'Ancient Ruins • Religious Sites',
    image: 'https://upload.wikimedia.org/wikipedia/commons/8/89/Bagan%2C_Burma.jpg',
    rating: 4.9,
    reviews: 66854,
    description: 'Over 2,000 brick temples dot the Bagan plain, a UNESCO World Heritage Site from the 11th–13th century. Sunrise hot-air balloon rides offer unforgettable panoramic views.',
  },
  {
    rank: 2,
    title: 'Shwedagon Pagoda',
    location: 'Yangon, Yangon Region',
    category: 'Religious Sites • Landmarks',
    image: 'https://upload.wikimedia.org/wikipedia/commons/c/c4/Shwedagon_Pagoda_2017.jpg',
    rating: 4.8,
    reviews: 45210,
    description: 'Covered in hundreds of gold plates and topped with thousands of diamonds, this 99-meter gilded stupa is the most sacred Buddhist pagoda in Myanmar.',
  },
  {
    rank: 3,
    title: 'Inle Lake',
    location: 'Nyaungshwe, Shan State',
    category: 'Bodies of Water • Nature',
    image: 'https://upload.wikimedia.org/wikipedia/commons/d/d8/Inle_Lake_%28Myanmar%29.jpg',
    rating: 4.8,
    reviews: 32114,
    description: 'A serene freshwater lake famous for leg-rowing fishermen, floating villages, and lotus weaving workshops. Explore by traditional longtail boat.',
  },
  {
    rank: 4,
    title: 'Mandalay Hill & Royal Palace',
    location: 'Mandalay, Mandalay Region',
    category: 'Historic Sites • Viewpoints',
    image: 'https://upload.wikimedia.org/wikipedia/commons/8/8d/Mandalay_Hill_3.jpg',
    rating: 4.6,
    reviews: 18742,
    description: 'Climb 1,729 steps to the hilltop pagoda for sweeping city views, then visit the last royal palace of the Burmese monarchy nearby.',
  },
  {
    rank: 5,
    title: 'U Bein Bridge',
    location: 'Amarapura, Mandalay',
    category: 'Bridges • Landmarks',
    image: 'https://upload.wikimedia.org/wikipedia/commons/1/1c/U_Bein_Bridge%2C_Mandalay.jpg',
    rating: 4.7,
    reviews: 15390,
    description: 'The world\'s oldest and longest teakwood bridge at 1.2 km, best photographed at sunset with silhouetted monks crossing.',
  },
  {
    rank: 6,
    title: 'Golden Rock (Kyaiktiyo Pagoda)',
    location: 'Mon State',
    category: 'Religious Sites • Viewpoints',
    image: 'https://upload.wikimedia.org/wikipedia/commons/e/eb/Golden_Rock.JPG',
    rating: 4.7,
    reviews: 12880,
    description: 'A gravity-defying golden boulder perched on a cliff edge with a small pagoda on top, held in place by a strand of Buddha\'s hair.',
  },
  {
    rank: 7,
    title: 'Ngapali Beach',
    location: 'Rakhine State',
    category: 'Beaches • Nature',
    image: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Ngapali_beach_and_surrounding_area%2C_Rakhine_State_05.jpg',
    rating: 4.8,
    reviews: 9874,
    description: 'Pristine white sand, clear waters and fishing villages line this 3 km unspoiled beach on the Bay of Bengal.',
  },
  {
    rank: 8,
    title: 'Myauk-U (Mrauk U)',
    location: 'Rakhine State',
    category: 'Ancient Ruins • Archaeological Sites',
    image: 'https://upload.wikimedia.org/wikipedia/commons/9/92/MysticalMraukU.jpg',
    rating: 4.6,
    reviews: 4211,
    description: 'Hundreds of stone temples and fortress-like pagodas built by the powerful Arakan Kingdom, often compared to a second Bagan.',
  },
  {
    rank: 9,
    title: 'Kakku Pagodas',
    location: 'Shan State',
    category: 'Religious Sites • Hidden Gems',
    image: 'https://upload.wikimedia.org/wikipedia/commons/4/49/Kakku_Pagodas.jpg',
    rating: 4.7,
    reviews: 3895,
    description: 'A forest of 2,478 slender stupas with intricate carvings, hidden in the hills near Inle Lake and cared for by the Pa-O people.',
  },
  {
    rank: 10,
    title: 'Kalaw to Inle Trek',
    location: 'Shan Highlands',
    category: 'Hiking Trails • Nature',
    image: 'https://upload.wikimedia.org/wikipedia/commons/c/cb/Kalaw_21.jpg',
    rating: 4.9,
    reviews: 6752,
    description: 'A 2–3 day trek through rolling hills, tea plantations and tribal villages connecting Kalaw and Inle Lake with overnight homestays.',
  },
  {
    rank: 11,
    title: 'Mount Popa',
    location: 'Near Bagan',
    category: 'Volcanoes • Religious Sites',
    image: 'https://upload.wikimedia.org/wikipedia/commons/7/76/Mount_Popa.JPG',
    rating: 4.5,
    reviews: 5431,
    description: 'An extinct volcano crowned by Taung Kalat monastery, reached by 777 steps with shrines to the 37 Nats.',
  },
  {
    rank: 12,
    title: 'Pyin Oo Lwin (Maymyo)',
    location: 'Mandalay Region',
    category: 'Parks • Gardens • Colonial Heritage',
    image: 'https://upload.wikimedia.org/wikipedia/commons/7/71/Pyinoolwin_--_Downtown.JPG',
    rating: 4.4,
    reviews: 3120,
    description: 'Cool-climate hill station with colonial mansions, Kandawgyi Botanical Garden and the scenic Pwe Kauk Waterfalls.',
  },
]

export function renderStars(rating: number): string {
  const full = Math.floor(rating)
  const half = rating % 1 >= 0.5 ? 1 : 0
  const empty = 5 - full - half
  const star = (filled: boolean, halfStar = false) => {
    if (halfStar) {
      return `<svg class="w-3.5 h-3.5 inline" viewBox="0 0 24 24" fill="none"><defs><linearGradient id="half"><stop offset="50%" stop-color="#00AA6C"/><stop offset="50%" stop-color="#E0E0E0"/></linearGradient></defs><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="url(#half)" stroke="#00AA6C" stroke-width="0.5"/></svg>`
    }
    return `<svg class="w-3.5 h-3.5 inline ${filled ? 'text-[#00AA6C]' : 'text-gray-300'}" viewBox="0 0 24 24" fill="${filled ? '#00AA6C' : 'none'}" stroke="${filled ? '#00AA6C' : '#CBD5E1'}" stroke-width="${filled ? '0' : '1.2'}"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`
  }
  let html = ''
  for (let i = 0; i < full; i++) html += star(true)
  if (half) html += star(false, true)
  for (let i = 0; i < empty; i++) html += star(false)
  return html
}

export function formatReviews(n: number): string {
  return n.toLocaleString('en-US')
}
