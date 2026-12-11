import type { VocabWord } from '@/lib/types'

/**
 * 内置词汇：雅思高频学术词，按常见话题归类。
 * 释义与例句为本项目原创示例，用于离线演示；正式备考可按需自行扩充。
 */
export const VOCABULARY: VocabWord[] = [
  /* 环境 */
  { id: 'v-mitigate', term: 'mitigate', phonetic: '/ˈmɪtɪɡeɪt/', pos: 'v.', meaning: '减轻，缓解（负面影响）', example: 'Planting trees can help mitigate the effects of air pollution.', exampleCn: '植树有助于减轻空气污染的影响。', synonyms: ['alleviate', 'ease', 'reduce'], tags: ['环境'] },
  { id: 'v-biodiversity', term: 'biodiversity', phonetic: '/ˌbaɪəʊdaɪˈvɜːsəti/', pos: 'n.', meaning: '生物多样性', example: 'Urban expansion is a major threat to biodiversity.', exampleCn: '城市扩张是生物多样性面临的主要威胁。', synonyms: ['variety of species'], tags: ['环境'] },
  { id: 'v-sustainable', term: 'sustainable', phonetic: '/səˈsteɪnəbl/', pos: 'adj.', meaning: '可持续的', example: 'Sustainable farming uses less water and fewer chemicals.', exampleCn: '可持续农业用水更少、化学品用量更低。', synonyms: ['renewable', 'viable'], tags: ['环境'] },
  { id: 'v-emission', term: 'emission', phonetic: '/ɪˈmɪʃn/', pos: 'n.', meaning: '排放（物）', example: 'Cutting carbon emissions requires international cooperation.', exampleCn: '削减碳排放需要国际合作。', synonyms: ['discharge', 'release'], tags: ['环境'] },
  { id: 'v-conservation', term: 'conservation', phonetic: '/ˌkɒnsəˈveɪʃn/', pos: 'n.', meaning: '保护，保育', example: 'Wildlife conservation depends on stable funding.', exampleCn: '野生动物保护依赖稳定的资金。', synonyms: ['preservation', 'protection'], tags: ['环境'] },
  { id: 'v-habitat', term: 'habitat', phonetic: '/ˈhæbɪtæt/', pos: 'n.', meaning: '栖息地', example: 'Wetlands provide a habitat for many endangered birds.', exampleCn: '湿地为许多濒危鸟类提供栖息地。', synonyms: ['environment', 'home'], tags: ['环境'] },

  /* 教育 */
  { id: 'v-curriculum', term: 'curriculum', phonetic: '/kəˈrɪkjələm/', pos: 'n.', meaning: '课程体系', example: 'Schools are adding financial literacy to the curriculum.', exampleCn: '学校正把金融素养纳入课程。', synonyms: ['syllabus', 'programme'], tags: ['教育'] },
  { id: 'v-literacy', term: 'literacy', phonetic: '/ˈlɪtərəsi/', pos: 'n.', meaning: '读写能力；素养', example: 'Digital literacy is now as important as reading and writing.', exampleCn: '数字素养如今与读写能力同等重要。', synonyms: ['competence', 'proficiency'], tags: ['教育'] },
  { id: 'v-vocational', term: 'vocational', phonetic: '/vəʊˈkeɪʃənl/', pos: 'adj.', meaning: '职业的，职业技能的', example: 'Vocational training gives students practical skills.', exampleCn: '职业培训让学生获得实用技能。', synonyms: ['professional', 'occupational'], tags: ['教育'] },
  { id: 'v-pedagogy', term: 'pedagogy', phonetic: '/ˈpedəɡɒdʒi/', pos: 'n.', meaning: '教学法，教育学', example: 'Good pedagogy adapts to the needs of different learners.', exampleCn: '好的教学法会适应不同学习者的需要。', synonyms: ['teaching method'], tags: ['教育'] },
  { id: 'v-assess', term: 'assess', phonetic: '/əˈses/', pos: 'v.', meaning: '评估，评价', example: 'Teachers assess students through both projects and exams.', exampleCn: '教师通过项目和考试两种方式评估学生。', synonyms: ['evaluate', 'appraise'], tags: ['教育'] },
  { id: 'v-compulsory', term: 'compulsory', phonetic: '/kəmˈpʌlsəri/', pos: 'adj.', meaning: '义务的，强制的', example: 'In some countries, education is compulsory until the age of 16.', exampleCn: '在一些国家，16 岁前教育是义务的。', synonyms: ['mandatory', 'obligatory'], tags: ['教育'] },

  /* 科技 */
  { id: 'v-automation', term: 'automation', phonetic: '/ˌɔːtəˈmeɪʃn/', pos: 'n.', meaning: '自动化', example: 'Automation has replaced many repetitive factory jobs.', exampleCn: '自动化取代了许多重复性的工厂岗位。', synonyms: ['mechanization'], tags: ['科技'] },
  { id: 'v-algorithm', term: 'algorithm', phonetic: '/ˈælɡərɪðəm/', pos: 'n.', meaning: '算法', example: 'The app uses an algorithm to recommend articles.', exampleCn: '这款应用使用算法推荐文章。', synonyms: ['procedure', 'formula'], tags: ['科技'] },
  { id: 'v-innovation', term: 'innovation', phonetic: '/ˌɪnəˈveɪʃn/', pos: 'n.', meaning: '创新；新事物', example: 'Innovation in renewable energy has lowered costs.', exampleCn: '可再生能源领域的创新降低了成本。', synonyms: ['invention', 'novelty'], tags: ['科技'] },
  { id: 'v-surveillance', term: 'surveillance', phonetic: '/sɜːˈveɪləns/', pos: 'n.', meaning: '监视，监控', example: 'Public surveillance cameras raise privacy concerns.', exampleCn: '公共监控摄像头引发隐私担忧。', synonyms: ['monitoring', 'observation'], tags: ['科技'] },
  { id: 'v-obsolete', term: 'obsolete', phonetic: '/ˈɒbsəliːt/', pos: 'adj.', meaning: '过时的，淘汰的', example: 'Skills that were valuable ten years ago may now be obsolete.', exampleCn: '十年前有价值的技能如今可能已过时。', synonyms: ['outdated', 'outmoded'], tags: ['科技'] },
  { id: 'v-connectivity', term: 'connectivity', phonetic: '/kəˌnekˈtɪvəti/', pos: 'n.', meaning: '连通性，网络连接', example: 'Rural areas often lack reliable internet connectivity.', exampleCn: '农村地区往往缺乏稳定的网络连接。', synonyms: ['connection', 'access'], tags: ['科技'] },

  /* 政府与社会 */
  { id: 'v-inequality', term: 'inequality', phonetic: '/ˌɪnɪˈkwɒləti/', pos: 'n.', meaning: '不平等', example: 'Income inequality has widened over the past two decades.', exampleCn: '过去二十年收入不平等加剧。', synonyms: ['disparity', 'imbalance'], tags: ['社会'] },
  { id: 'v-welfare', term: 'welfare', phonetic: '/ˈwelfeə/', pos: 'n.', meaning: '福利；福祉', example: 'The welfare system supports families on low incomes.', exampleCn: '福利体系为低收入家庭提供支持。', synonyms: ['well-being', 'benefit'], tags: ['社会'] },
  { id: 'v-infrastructure', term: 'infrastructure', phonetic: '/ˈɪnfrəstrʌktʃə/', pos: 'n.', meaning: '基础设施', example: 'The government is investing in transport infrastructure.', exampleCn: '政府正在投资交通基础设施。', synonyms: ['facilities', 'framework'], tags: ['社会'] },
  { id: 'v-legislation', term: 'legislation', phonetic: '/ˌledʒɪsˈleɪʃn/', pos: 'n.', meaning: '立法，法规', example: 'New legislation limits single-use plastics.', exampleCn: '新法规限制一次性塑料。', synonyms: ['law', 'regulation'], tags: ['社会'] },
  { id: 'v-incentive', term: 'incentive', phonetic: '/ɪnˈsentɪv/', pos: 'n.', meaning: '激励，诱因', example: 'Tax incentives encourage companies to hire young people.', exampleCn: '税收激励鼓励企业雇用年轻人。', synonyms: ['motivation', 'stimulus'], tags: ['社会'] },
  { id: 'v-demographic', term: 'demographic', phonetic: '/ˌdeməˈɡræfɪk/', pos: 'adj.', meaning: '人口结构的', example: 'Demographic change is reshaping the labour market.', exampleCn: '人口结构变化正在重塑劳动力市场。', synonyms: ['population-related'], tags: ['社会'] },

  /* 健康 */
  { id: 'v-obesity', term: 'obesity', phonetic: '/əʊˈbiːsəti/', pos: 'n.', meaning: '肥胖症', example: 'Childhood obesity has become a public health crisis.', exampleCn: '儿童肥胖已成为公共卫生危机。', synonyms: ['overweight'], tags: ['健康'] },
  { id: 'v-sedentary', term: 'sedentary', phonetic: '/ˈsednteri/', pos: 'adj.', meaning: '久坐的', example: 'A sedentary lifestyle increases the risk of heart disease.', exampleCn: '久坐的生活方式会增加心脏病风险。', synonyms: ['inactive', 'desk-bound'], tags: ['健康'] },
  { id: 'v-nutrition', term: 'nutrition', phonetic: '/nuˈtrɪʃn/', pos: 'n.', meaning: '营养', example: 'Good nutrition is essential for children’s development.', exampleCn: '良好的营养对儿童发育至关重要。', synonyms: ['diet', 'nourishment'], tags: ['健康'] },
  { id: 'v-epidemic', term: 'epidemic', phonetic: '/ˌepɪˈdemɪk/', pos: 'n.', meaning: '流行病；（坏事）盛行', example: 'The country struggled to contain the epidemic.', exampleCn: '该国艰难地控制这场流行病。', synonyms: ['outbreak', 'plague'], tags: ['健康'] },
  { id: 'v-immunity', term: 'immunity', phonetic: '/ɪˈmjuːnəti/', pos: 'n.', meaning: '免疫力；豁免', example: 'Vaccination builds immunity against the virus.', exampleCn: '接种疫苗可建立对病毒的免疫力。', synonyms: ['resistance', 'protection'], tags: ['健康'] },
  { id: 'v-wellbeing', term: 'wellbeing', phonetic: '/ˌwelˈbiːɪŋ/', pos: 'n.', meaning: '幸福感，身心安康', example: 'Flexible hours can improve employees’ wellbeing.', exampleCn: '弹性工时可以改善员工的身心状态。', synonyms: ['health', 'welfare'], tags: ['健康'] },

  /* 经济与工作 */
  { id: 'v-productivity', term: 'productivity', phonetic: '/ˌprɒdʌkˈtɪvəti/', pos: 'n.', meaning: '生产力，效率', example: 'Long working hours do not always raise productivity.', exampleCn: '长时间工作并不总能提高生产率。', synonyms: ['efficiency', 'output'], tags: ['经济'] },
  { id: 'v-entrepreneur', term: 'entrepreneur', phonetic: '/ˌɒntrəprəˈnɜː/', pos: 'n.', meaning: '创业者，企业家', example: 'The city offers grants to young entrepreneurs.', exampleCn: '这座城市为年轻创业者提供资助。', synonyms: ['business owner', 'founder'], tags: ['经济'] },
  { id: 'v-unemployment', term: 'unemployment', phonetic: '/ˌʌnɪmˈplɔɪmənt/', pos: 'n.', meaning: '失业', example: 'Youth unemployment rose sharply after the recession.', exampleCn: '经济衰退后青年失业率急剧上升。', synonyms: ['joblessness'], tags: ['经济'] },
  { id: 'v-income', term: 'income', phonetic: '/ˈɪnkʌm/', pos: 'n.', meaning: '收入', example: 'Household income varies widely across the region.', exampleCn: '该地区家庭收入差异很大。', synonyms: ['earnings', 'revenue'], tags: ['经济'] },
  { id: 'v-globalisation', term: 'globalisation', phonetic: '/ˌɡləʊbəlaɪˈzeɪʃn/', pos: 'n.', meaning: '全球化', example: 'Globalisation has made supply chains more complex.', exampleCn: '全球化使供应链更加复杂。', synonyms: ['internationalisation'], tags: ['经济'] },
  { id: 'v-competitive', term: 'competitive', phonetic: '/kəmˈpetətɪv/', pos: 'adj.', meaning: '有竞争力的；竞争激烈的', example: 'The job market for graduates is highly competitive.', exampleCn: '毕业生就业市场竞争激烈。', synonyms: ['rivalrous', 'cut-throat'], tags: ['经济'] },
]
