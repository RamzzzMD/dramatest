const express = require('express')
const axios = require('axios')
const cors = require('cors')
const path = require('path')

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(express.static(path.join(__dirname, 'public')))

// ── Scraper Functions ──────────────────────────────────────────
async function dramaboxSearch(q) {
  try {
    const r = await axios.get(
      `https://www.dramabox.com/search?searchValue=${encodeURIComponent(q)}`,
      { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36' }, timeout: 15000 }
    )
    const json = JSON.parse(
      r.data.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]
    )
    const list = json.props.pageProps.bookList || []
    return {
      query: q,
      total: list.length,
      results: list.map(v => ({
        id: v.bookId,
        title: v.bookName,
        titleEn: v.bookNameEn,
        episodes: v.totalChapterNum,
        description: v.introduction,
        cover: v.coverCutWap || v.coverWap,
        play_url: `https://www.dramabox.com/video/${v.bookId}_${v.bookNameEn}/${v.chapterId}_Episode-1`
      }))
    }
  } catch (e) {
    return { status: 'error', msg: e.message }
  }
}

async function dramaboxDetail(url) {
  try {
    const r = await axios.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36' },
      timeout: 15000
    })
    const html = r.data
    const j = JSON.parse(
      html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]
    )
    const info = j.props.pageProps.bookInfo || j.props.pageProps.book || {}
    const totalEpisodes =
      Number(html.match(/Episodes<\/span><span[^>]*>\([\s\S]*?\/<!-- -->\s*(\d+)/)?.[1]) ||
      info.chapterCount || null

    // Extract episode list if available
    const chapters = j.props.pageProps.chapterList || j.props.pageProps.chapters || []
    const episodes = chapters.slice(0, 60).map((c, i) => ({
      number: i + 1,
      id: c.chapterId,
      title: c.chapterName || `Episode ${i + 1}`,
      url: `https://www.dramabox.com/video/${info.bookId}_${info.bookNameEn}/${c.chapterId}_Episode-${i + 1}`
    }))

    return {
      id: info.bookId,
      title: info.bookName,
      titleEn: info.bookNameEn,
      description: info.introduction,
      totalEpisodes,
      thumbnail: info.cover ? info.cover.split('@')[0] : null,
      tags: info.typeTwoNames || info.tags || [],
      labels: info.labels || [],
      language: info.language || info.simpleLanguage || null,
      viewCount: info.viewCount,
      followCount: info.followCount,
      firstEpisode: url,
      episodes
    }
  } catch (e) {
    return { status: 'error', msg: e.message }
  }
}

// ── Featured dramas for homepage ──────────────────────────────
const FEATURED_DRAMAS = [
  {
    id: '41000107757',
    title: 'How to Divorce a Billionaire',
    titleEn: 'How-to-Divorce-a-Billionaire',
    chapterId: '582468611',
    description: 'Seorang pengacara wanita secara tak terduga dipekerjakan oleh suami miliardernya yang terasing untuk menjadi pengacaranya dalam perceraian. Di antara serangkaian kesalahpahaman, mereka kembali menemukan perasaan satu sama lain.',
    cover: 'https://hwztchapter.dramaboxdb.com/data/cppartner/4x1/41x0/410x0/41000107757/41000107757.jpg',
    episodes: 60, genre: 'Roman, Drama', rating: '9.2'
  },
  {
    id: '41000122438',
    title: 'Divorce A Billionaire To Marry Him!',
    titleEn: 'Divorce-A-Billionaire-To-Marry-Him',
    chapterId: '601903203',
    description: 'Alex Blackwell dan Lydia Bale menikah karena dekrit. Setahun kemudian, Lydia ditugaskan sebagai asisten pribadi Alex. Tanpa mereka sadari, mereka sebenarnya adalah suami istri...',
    cover: 'https://hwztchapter.dramaboxdb.com/data/cppartner/4x1/41x0/410x0/41000122438/41000122438.jpg',
    episodes: 73, genre: 'Roman, Komedi', rating: '8.8'
  },
  {
    id: '41000098234',
    title: 'The Substitute Bride',
    titleEn: 'The-Substitute-Bride',
    chapterId: '550123456',
    description: 'Dijual oleh keluarganya sebagai pengantin pengganti, seorang wanita muda menemukan kekuatan dalam dirinya untuk menghadapi dunia kejam para orang kaya.',
    cover: 'https://hwztchapter.dramaboxdb.com/data/cppartner/4x1/41x0/410x0/41000107757/41000107757.jpg',
    episodes: 80, genre: 'Drama, Thriller', rating: '8.5'
  }
]

// ── API Routes ─────────────────────────────────────────────────
app.get('/api/search', async (req, res) => {
  const q = req.query.q
  if (!q) return res.json({ error: 'Query diperlukan' })
  const result = await dramaboxSearch(q)
  res.json(result)
})

app.get('/api/detail', async (req, res) => {
  const url = req.query.url
  if (!url) return res.json({ error: 'URL diperlukan' })
  const result = await dramaboxDetail(url)
  res.json(result)
})

app.get('/api/featured', async (req, res) => {
  res.json({ dramas: FEATURED_DRAMAS })
})

// ── SPA fallback ───────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
})

app.listen(PORT, () => {
  console.log(`\n🎬 DramaStream berjalan di http://localhost:${PORT}\n`)
})
