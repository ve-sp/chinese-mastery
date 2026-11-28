import { normalizePinyin } from './pinyin'

/**
 * Valid standard Mandarin pinyin syllables (toneless, lowercase, ü spelled "ü").
 *
 * Follows standard orthography: after j/q/x/y the ü is written "u" (ju, xue,
 * yuan), so only n/l syllables carry a written "ü" (nü, lüe). Includes the
 * interjection syllables ê, m, n, ng, hm and hng.
 */
const SYLLABLES_TEXT = `
  a ai an ang ao e ei en eng er o ou ê
  yi ya yao ye you yan yin yang ying yong yu yue yuan yun yo
  wu wa wo wai wei wan wen wang weng
  ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
  pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
  ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
  fa fan fang fei fen feng fo fou fu
  da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo
  ta tai tan tang tao te tei teng ti tian tiao tie ting tong tou tu tuan tui tun tuo
  na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nun nuo nü nüe
  la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lü lüe
  ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
  ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
  ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo
  ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
  qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
  xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
  zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo
  cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo
  sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo
  ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
  za zai zan zang zao ze zei zen zeng zi zong zou zu zuan zui zun zuo
  ca cai can cang cao ce cen ceng ci cong cou cu cuan cui cun cuo
  sa sai san sang sao se sen seng si song sou su suan sui sun suo
  m n ng hm hng
`

export const PINYIN_SYLLABLES: ReadonlySet<string> = new Set(
  SYLLABLES_TEXT.trim().split(/\s+/),
)

/** Combining tone marks for tones 1–4 (the diaeresis on ü is kept). */
const TONE_MARKS_RE = /[̀́̄̌]/g

/**
 * Reduce a single syllable to its bare toneless form: trims, lowercases,
 * unifies ü / u: / v to "ü", and drops a trailing tone digit (0–5) or any
 * tone mark.
 */
function toBareSyllable(syllable: string): string {
  return normalizePinyin(syllable.trim())
    .replace(/[0-5]$/, '')
    .normalize('NFD')
    .replace(TONE_MARKS_RE, '')
    .normalize('NFC')
}

/**
 * Whether the input is one valid standard Mandarin pinyin syllable.
 * Accepts toneless, tone-marked ("lǜ") or tone-numbered ("lv4", "nu:3") forms.
 */
export function isValidPinyinSyllable(syllable: string): boolean {
  return PINYIN_SYLLABLES.has(toBareSyllable(syllable))
}
