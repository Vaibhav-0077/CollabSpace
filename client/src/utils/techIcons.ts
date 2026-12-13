import { Rect, Path as FabricPath, Textbox, Group, type FabricObject } from 'fabric';
import { nanoid } from 'nanoid';
import {
  siNodedotjs,
  siPython,
  siJavascript,
  siTypescript,
  siOpenjdk,
  siGo,
  siRust,
  siCplusplus,
  siReact,
  siNextdotjs,
  siVuedotjs,
  siAngular,
  siExpress,
  siTailwindcss,
  siVite,
  siFastapi,
  siDjango,
  siSpringboot,
  siGraphql,
  siSocketdotio,
  siPrisma,
  siZod,
  siPytorch,
  siTensorflow,
  siPandas,
  siScikitlearn,
  siJest,
  siMongodb,
  siPostgresql,
  siMysql,
  siRedis,
  siSqlite,
  siFirebase,
  siSupabase,
  siElasticsearch,
  siApachekafka,
  siRabbitmq,
  siDocker,
  siKubernetes,
  siGooglecloud,
  siCloudflare,
  siVercel,
  siGit,
  siGithub,
  siLinux,
  siNginx,
  siPostman,
  siNpm,
  siHtml5,
  siCss,
  siPhp,
  siRuby,
  siSwift,
  siKotlin,
  siDart,
  siScala,
  siR,
  siC,
  siDotnet,
  siDeno,
  siBun,
  siSolidity,
  siWebassembly,
  siSvelte,
  siNuxt,
  siNestjs,
  siFlask,
  siLaravel,
  siRubyonrails,
  siFlutter,
  siRedux,
  siReactquery,
  siTrpc,
  siDrizzle,
  siAstro,
  siRemix,
  siElectron,
  siTauri,
  siBootstrap,
  siMui,
  siSass,
  siThreedotjs,
  siVitest,
  siCypress,
  siMariadb,
  siApachecassandra,
  siCockroachlabs,
  siInfluxdb,
  siNeo4j,
  siClickhouse,
  siAppwrite,
  siTerraform,
  siAnsible,
  siJenkins,
  siGithubactions,
  siGitlab,
  siBitbucket,
  siRender,
  siNetlify,
  siRailway,
  siCloudflareworkers,
  siApache,
  siCaddy,
  siTraefikproxy,
  siPrometheus,
  siGrafana,
  siSentry,
  siFigma,
  siSwagger,
  siPnpm,
  siYarn,
  siWebpack,
  siEslint,
  siGooglegemini,
  siAnthropic,
  siHuggingface,
  siLangchain,
  siOllama,
  siAuth0,
  siJsonwebtokens,
  siStripe,
} from 'simple-icons';

export type TechCategory =
  | 'Languages & Runtimes'
  | 'Frameworks & Libraries'
  | 'Databases & Messaging'
  | 'Cloud, DevOps & Tools'
  | 'AI & SaaS Services';

export type TechShapeId =
  | 'tech-nodejs'
  | 'tech-python'
  | 'tech-javascript'
  | 'tech-typescript'
  | 'tech-java'
  | 'tech-go'
  | 'tech-rust'
  | 'tech-cpp'
  | 'tech-html5'
  | 'tech-css'
  | 'tech-c'
  | 'tech-dotnet'
  | 'tech-php'
  | 'tech-ruby'
  | 'tech-swift'
  | 'tech-kotlin'
  | 'tech-dart'
  | 'tech-scala'
  | 'tech-r'
  | 'tech-deno'
  | 'tech-bun'
  | 'tech-solidity'
  | 'tech-wasm'
  | 'tech-react'
  | 'tech-nextjs'
  | 'tech-vue'
  | 'tech-angular'
  | 'tech-express'
  | 'tech-tailwind'
  | 'tech-vite'
  | 'tech-fastapi'
  | 'tech-django'
  | 'tech-springboot'
  | 'tech-graphql'
  | 'tech-socketio'
  | 'tech-prisma'
  | 'tech-zod'
  | 'tech-pytorch'
  | 'tech-tensorflow'
  | 'tech-pandas'
  | 'tech-sklearn'
  | 'tech-jest'
  | 'tech-svelte'
  | 'tech-nuxt'
  | 'tech-nestjs'
  | 'tech-flask'
  | 'tech-laravel'
  | 'tech-rails'
  | 'tech-flutter'
  | 'tech-redux'
  | 'tech-reactquery'
  | 'tech-trpc'
  | 'tech-drizzle'
  | 'tech-astro'
  | 'tech-remix'
  | 'tech-electron'
  | 'tech-tauri'
  | 'tech-bootstrap'
  | 'tech-mui'
  | 'tech-sass'
  | 'tech-threejs'
  | 'tech-vitest'
  | 'tech-cypress'
  | 'tech-mongodb'
  | 'tech-postgresql'
  | 'tech-mysql'
  | 'tech-redis'
  | 'tech-sqlite'
  | 'tech-firebase'
  | 'tech-supabase'
  | 'tech-elastic'
  | 'tech-kafka'
  | 'tech-rabbitmq'
  | 'tech-mariadb'
  | 'tech-cassandra'
  | 'tech-cockroachdb'
  | 'tech-influxdb'
  | 'tech-neo4j'
  | 'tech-clickhouse'
  | 'tech-appwrite'
  | 'tech-docker'
  | 'tech-kubernetes'
  | 'tech-gcp'
  | 'tech-cloudflare'
  | 'tech-vercel'
  | 'tech-git'
  | 'tech-github'
  | 'tech-linux'
  | 'tech-nginx'
  | 'tech-postman'
  | 'tech-npm'
  | 'tech-terraform'
  | 'tech-ansible'
  | 'tech-jenkins'
  | 'tech-ghactions'
  | 'tech-gitlab'
  | 'tech-bitbucket'
  | 'tech-render'
  | 'tech-netlify'
  | 'tech-railway'
  | 'tech-cfworkers'
  | 'tech-apache'
  | 'tech-caddy'
  | 'tech-traefik'
  | 'tech-prometheus'
  | 'tech-grafana'
  | 'tech-sentry'
  | 'tech-figma'
  | 'tech-swagger'
  | 'tech-pnpm'
  | 'tech-yarn'
  | 'tech-webpack'
  | 'tech-eslint'
  | 'tech-gemini'
  | 'tech-anthropic'
  | 'tech-huggingface'
  | 'tech-langchain'
  | 'tech-ollama'
  | 'tech-auth0'
  | 'tech-jwt'
  | 'tech-stripe';

export interface TechIconEntry {
  id: TechShapeId;
  name: string;
  category: TechCategory;
  path: string;
  hex: string;
  darkMono?: boolean;
  badgeBg?: string;
  keywords: string[];
}

export const TECH_ICONS: TechIconEntry[] = [
  // Languages & Runtimes
  {
    id: 'tech-nodejs',
    name: 'Node.js',
    category: 'Languages & Runtimes',
    path: siNodedotjs.path,
    hex: siNodedotjs.hex,
    keywords: ['node', 'nodejs', 'javascript', 'runtime', 'backend', 'server'],
  },
  {
    id: 'tech-python',
    name: 'Python',
    category: 'Languages & Runtimes',
    path: siPython.path,
    hex: siPython.hex,
    keywords: ['python', 'py', 'ai', 'ml', 'data', 'backend', 'script'],
  },
  {
    id: 'tech-javascript',
    name: 'JavaScript',
    category: 'Languages & Runtimes',
    path: siJavascript.path,
    hex: siJavascript.hex,
    badgeBg: '#0f172a',
    keywords: ['javascript', 'js', 'es6', 'web', 'frontend'],
  },
  {
    id: 'tech-typescript',
    name: 'TypeScript',
    category: 'Languages & Runtimes',
    path: siTypescript.path,
    hex: siTypescript.hex,
    keywords: ['typescript', 'ts', 'typed', 'javascript', 'frontend', 'backend'],
  },
  {
    id: 'tech-java',
    name: 'Java',
    category: 'Languages & Runtimes',
    path: siOpenjdk.path,
    hex: siOpenjdk.hex,
    darkMono: true,
    keywords: ['java', 'jdk', 'openjdk', 'jvm', 'backend'],
  },
  {
    id: 'tech-go',
    name: 'Go',
    category: 'Languages & Runtimes',
    path: siGo.path,
    hex: siGo.hex,
    keywords: ['go', 'golang', 'microservice', 'backend'],
  },
  {
    id: 'tech-rust',
    name: 'Rust',
    category: 'Languages & Runtimes',
    path: siRust.path,
    hex: siRust.hex,
    darkMono: true,
    keywords: ['rust', 'systems', 'wasm', 'cargo'],
  },
  {
    id: 'tech-cpp',
    name: 'C++',
    category: 'Languages & Runtimes',
    path: siCplusplus.path,
    hex: siCplusplus.hex,
    keywords: ['cpp', 'c++', 'systems', 'compiled'],
  },
  {
    id: 'tech-html5',
    name: 'HTML5',
    category: 'Languages & Runtimes',
    path: siHtml5.path,
    hex: siHtml5.hex,
    keywords: ['html', 'html5', 'markup', 'web', 'frontend'],
  },
  {
    id: 'tech-css',
    name: 'CSS3',
    category: 'Languages & Runtimes',
    path: siCss.path,
    hex: siCss.hex,
    keywords: ['css', 'css3', 'styles', 'web', 'frontend'],
  },
  {
    id: 'tech-c',
    name: 'C',
    category: 'Languages & Runtimes',
    path: siC.path,
    hex: siC.hex,
    badgeBg: '#0f172a',
    keywords: ['c', 'clang', 'embedded', 'systems', 'kernel'],
  },
  {
    id: 'tech-dotnet',
    name: '.NET / C#',
    category: 'Languages & Runtimes',
    path: siDotnet.path,
    hex: siDotnet.hex,
    keywords: ['dotnet', 'csharp', 'c#', 'aspnet', 'microsoft', 'backend'],
  },
  {
    id: 'tech-php',
    name: 'PHP',
    category: 'Languages & Runtimes',
    path: siPhp.path,
    hex: siPhp.hex,
    keywords: ['php', 'web', 'backend', 'laravel', 'server'],
  },
  {
    id: 'tech-ruby',
    name: 'Ruby',
    category: 'Languages & Runtimes',
    path: siRuby.path,
    hex: siRuby.hex,
    keywords: ['ruby', 'rb', 'rails', 'backend', 'script'],
  },
  {
    id: 'tech-swift',
    name: 'Swift',
    category: 'Languages & Runtimes',
    path: siSwift.path,
    hex: siSwift.hex,
    keywords: ['swift', 'ios', 'macos', 'apple', 'mobile'],
  },
  {
    id: 'tech-kotlin',
    name: 'Kotlin',
    category: 'Languages & Runtimes',
    path: siKotlin.path,
    hex: siKotlin.hex,
    keywords: ['kotlin', 'android', 'jvm', 'mobile', 'backend'],
  },
  {
    id: 'tech-dart',
    name: 'Dart',
    category: 'Languages & Runtimes',
    path: siDart.path,
    hex: siDart.hex,
    keywords: ['dart', 'flutter', 'mobile', 'cross-platform'],
  },
  {
    id: 'tech-scala',
    name: 'Scala',
    category: 'Languages & Runtimes',
    path: siScala.path,
    hex: siScala.hex,
    keywords: ['scala', 'jvm', 'spark', 'functional', 'data'],
  },
  {
    id: 'tech-r',
    name: 'R Lang',
    category: 'Languages & Runtimes',
    path: siR.path,
    hex: siR.hex,
    keywords: ['r', 'statistics', 'data science', 'analytics'],
  },
  {
    id: 'tech-deno',
    name: 'Deno',
    category: 'Languages & Runtimes',
    path: siDeno.path,
    hex: siDeno.hex,
    darkMono: true,
    keywords: ['deno', 'typescript', 'javascript', 'runtime'],
  },
  {
    id: 'tech-bun',
    name: 'Bun',
    category: 'Languages & Runtimes',
    path: siBun.path,
    hex: siBun.hex,
    darkMono: true,
    keywords: ['bun', 'javascript', 'typescript', 'runtime', 'bundler'],
  },
  {
    id: 'tech-solidity',
    name: 'Solidity',
    category: 'Languages & Runtimes',
    path: siSolidity.path,
    hex: siSolidity.hex,
    darkMono: true,
    keywords: ['solidity', 'ethereum', 'smart contract', 'web3', 'blockchain'],
  },
  {
    id: 'tech-wasm',
    name: 'WebAssembly',
    category: 'Languages & Runtimes',
    path: siWebassembly.path,
    hex: siWebassembly.hex,
    keywords: ['wasm', 'webassembly', 'binary', 'browser', 'systems'],
  },

  // Frameworks & Libraries
  {
    id: 'tech-react',
    name: 'React',
    category: 'Frameworks & Libraries',
    path: siReact.path,
    hex: siReact.hex,
    badgeBg: '#0f172a',
    keywords: ['react', 'reactjs', 'ui', 'frontend', 'library', 'jsx'],
  },
  {
    id: 'tech-nextjs',
    name: 'Next.js',
    category: 'Frameworks & Libraries',
    path: siNextdotjs.path,
    hex: siNextdotjs.hex,
    darkMono: true,
    keywords: ['nextjs', 'next', 'react', 'ssr', 'fullstack'],
  },
  {
    id: 'tech-vue',
    name: 'Vue.js',
    category: 'Frameworks & Libraries',
    path: siVuedotjs.path,
    hex: siVuedotjs.hex,
    keywords: ['vue', 'vuejs', 'frontend', 'spa'],
  },
  {
    id: 'tech-angular',
    name: 'Angular',
    category: 'Frameworks & Libraries',
    path: siAngular.path,
    hex: siAngular.hex,
    darkMono: true,
    keywords: ['angular', 'frontend', 'framework', 'google'],
  },
  {
    id: 'tech-express',
    name: 'Express',
    category: 'Frameworks & Libraries',
    path: siExpress.path,
    hex: siExpress.hex,
    darkMono: true,
    keywords: ['express', 'expressjs', 'node', 'api', 'rest', 'backend'],
  },
  {
    id: 'tech-tailwind',
    name: 'Tailwind',
    category: 'Frameworks & Libraries',
    path: siTailwindcss.path,
    hex: siTailwindcss.hex,
    keywords: ['tailwind', 'tailwindcss', 'css', 'styling', 'ui'],
  },
  {
    id: 'tech-vite',
    name: 'Vite',
    category: 'Frameworks & Libraries',
    path: siVite.path,
    hex: siVite.hex,
    keywords: ['vite', 'bundler', 'build', 'frontend'],
  },
  {
    id: 'tech-fastapi',
    name: 'FastAPI',
    category: 'Frameworks & Libraries',
    path: siFastapi.path,
    hex: siFastapi.hex,
    keywords: ['fastapi', 'python', 'api', 'rest', 'backend'],
  },
  {
    id: 'tech-django',
    name: 'Django',
    category: 'Frameworks & Libraries',
    path: siDjango.path,
    hex: siDjango.hex,
    darkMono: true,
    keywords: ['django', 'python', 'web', 'backend'],
  },
  {
    id: 'tech-springboot',
    name: 'Spring Boot',
    category: 'Frameworks & Libraries',
    path: siSpringboot.path,
    hex: siSpringboot.hex,
    keywords: ['spring', 'springboot', 'java', 'microservice'],
  },
  {
    id: 'tech-graphql',
    name: 'GraphQL',
    category: 'Frameworks & Libraries',
    path: siGraphql.path,
    hex: siGraphql.hex,
    keywords: ['graphql', 'api', 'query', 'schema'],
  },
  {
    id: 'tech-socketio',
    name: 'Socket.IO',
    category: 'Frameworks & Libraries',
    path: siSocketdotio.path,
    hex: siSocketdotio.hex,
    darkMono: true,
    keywords: ['socket', 'socketio', 'websocket', 'realtime'],
  },
  {
    id: 'tech-prisma',
    name: 'Prisma',
    category: 'Frameworks & Libraries',
    path: siPrisma.path,
    hex: siPrisma.hex,
    darkMono: true,
    keywords: ['prisma', 'orm', 'database', 'typescript'],
  },
  {
    id: 'tech-zod',
    name: 'Zod',
    category: 'Frameworks & Libraries',
    path: siZod.path,
    hex: siZod.hex,
    keywords: ['zod', 'validation', 'schema', 'typescript'],
  },
  {
    id: 'tech-pytorch',
    name: 'PyTorch',
    category: 'Frameworks & Libraries',
    path: siPytorch.path,
    hex: siPytorch.hex,
    keywords: ['pytorch', 'python', 'ml', 'ai', 'deep learning'],
  },
  {
    id: 'tech-tensorflow',
    name: 'TensorFlow',
    category: 'Frameworks & Libraries',
    path: siTensorflow.path,
    hex: siTensorflow.hex,
    keywords: ['tensorflow', 'ml', 'ai', 'python', 'neural'],
  },
  {
    id: 'tech-pandas',
    name: 'Pandas',
    category: 'Frameworks & Libraries',
    path: siPandas.path,
    hex: siPandas.hex,
    darkMono: true,
    keywords: ['pandas', 'python', 'data', 'dataframe', 'analytics'],
  },
  {
    id: 'tech-sklearn',
    name: 'Scikit-learn',
    category: 'Frameworks & Libraries',
    path: siScikitlearn.path,
    hex: siScikitlearn.hex,
    keywords: ['scikit', 'sklearn', 'machine learning', 'python', 'ml'],
  },
  {
    id: 'tech-jest',
    name: 'Jest',
    category: 'Frameworks & Libraries',
    path: siJest.path,
    hex: siJest.hex,
    keywords: ['jest', 'testing', 'unit test', 'javascript'],
  },
  {
    id: 'tech-svelte',
    name: 'Svelte',
    category: 'Frameworks & Libraries',
    path: siSvelte.path,
    hex: siSvelte.hex,
    keywords: ['svelte', 'sveltekit', 'frontend', 'ui', 'framework'],
  },
  {
    id: 'tech-nuxt',
    name: 'Nuxt',
    category: 'Frameworks & Libraries',
    path: siNuxt.path,
    hex: siNuxt.hex,
    keywords: ['nuxt', 'nuxtjs', 'vue', 'ssr', 'fullstack'],
  },
  {
    id: 'tech-nestjs',
    name: 'NestJS',
    category: 'Frameworks & Libraries',
    path: siNestjs.path,
    hex: siNestjs.hex,
    keywords: ['nestjs', 'nest', 'node', 'typescript', 'backend', 'api'],
  },
  {
    id: 'tech-flask',
    name: 'Flask',
    category: 'Frameworks & Libraries',
    path: siFlask.path,
    hex: siFlask.hex,
    keywords: ['flask', 'python', 'api', 'wsgi', 'backend'],
  },
  {
    id: 'tech-laravel',
    name: 'Laravel',
    category: 'Frameworks & Libraries',
    path: siLaravel.path,
    hex: siLaravel.hex,
    keywords: ['laravel', 'php', 'web', 'mvc', 'backend'],
  },
  {
    id: 'tech-rails',
    name: 'Ruby on Rails',
    category: 'Frameworks & Libraries',
    path: siRubyonrails.path,
    hex: siRubyonrails.hex,
    keywords: ['rails', 'ruby', 'rubyonrails', 'mvc', 'backend'],
  },
  {
    id: 'tech-flutter',
    name: 'Flutter',
    category: 'Frameworks & Libraries',
    path: siFlutter.path,
    hex: siFlutter.hex,
    keywords: ['flutter', 'dart', 'mobile', 'ios', 'android', 'ui'],
  },
  {
    id: 'tech-redux',
    name: 'Redux',
    category: 'Frameworks & Libraries',
    path: siRedux.path,
    hex: siRedux.hex,
    keywords: ['redux', 'state', 'store', 'react', 'frontend'],
  },
  {
    id: 'tech-reactquery',
    name: 'TanStack Query',
    category: 'Frameworks & Libraries',
    path: siReactquery.path,
    hex: siReactquery.hex,
    keywords: ['react query', 'tanstack', 'cache', 'fetch', 'react'],
  },
  {
    id: 'tech-trpc',
    name: 'tRPC',
    category: 'Frameworks & Libraries',
    path: siTrpc.path,
    hex: siTrpc.hex,
    keywords: ['trpc', 'rpc', 'typescript', 'api', 'fullstack'],
  },
  {
    id: 'tech-drizzle',
    name: 'Drizzle ORM',
    category: 'Frameworks & Libraries',
    path: siDrizzle.path,
    hex: siDrizzle.hex,
    badgeBg: '#0f172a',
    keywords: ['drizzle', 'orm', 'sql', 'typescript', 'database'],
  },
  {
    id: 'tech-astro',
    name: 'Astro',
    category: 'Frameworks & Libraries',
    path: siAstro.path,
    hex: siAstro.hex,
    keywords: ['astro', 'ssg', 'web', 'content', 'frontend'],
  },
  {
    id: 'tech-remix',
    name: 'Remix',
    category: 'Frameworks & Libraries',
    path: siRemix.path,
    hex: siRemix.hex,
    darkMono: true,
    keywords: ['remix', 'react', 'ssr', 'fullstack', 'router'],
  },
  {
    id: 'tech-electron',
    name: 'Electron',
    category: 'Frameworks & Libraries',
    path: siElectron.path,
    hex: siElectron.hex,
    keywords: ['electron', 'desktop', 'app', 'chromium', 'node'],
  },
  {
    id: 'tech-tauri',
    name: 'Tauri',
    category: 'Frameworks & Libraries',
    path: siTauri.path,
    hex: siTauri.hex,
    keywords: ['tauri', 'desktop', 'rust', 'webview', 'app'],
  },
  {
    id: 'tech-bootstrap',
    name: 'Bootstrap',
    category: 'Frameworks & Libraries',
    path: siBootstrap.path,
    hex: siBootstrap.hex,
    keywords: ['bootstrap', 'css', 'ui', 'grid', 'components'],
  },
  {
    id: 'tech-mui',
    name: 'Material UI',
    category: 'Frameworks & Libraries',
    path: siMui.path,
    hex: siMui.hex,
    keywords: ['mui', 'material ui', 'react', 'ui', 'design system'],
  },
  {
    id: 'tech-sass',
    name: 'Sass / SCSS',
    category: 'Frameworks & Libraries',
    path: siSass.path,
    hex: siSass.hex,
    keywords: ['sass', 'scss', 'css', 'preprocessor', 'styling'],
  },
  {
    id: 'tech-threejs',
    name: 'Three.js',
    category: 'Frameworks & Libraries',
    path: siThreedotjs.path,
    hex: siThreedotjs.hex,
    darkMono: true,
    keywords: ['threejs', 'webgl', '3d', 'canvas', 'graphics'],
  },
  {
    id: 'tech-vitest',
    name: 'Vitest',
    category: 'Frameworks & Libraries',
    path: siVitest.path,
    hex: siVitest.hex,
    badgeBg: '#0f172a',
    keywords: ['vitest', 'vite', 'testing', 'unit test'],
  },
  {
    id: 'tech-cypress',
    name: 'Cypress',
    category: 'Frameworks & Libraries',
    path: siCypress.path,
    hex: siCypress.hex,
    keywords: ['cypress', 'e2e', 'testing', 'qa', 'automation'],
  },

  // Databases & Messaging
  {
    id: 'tech-mongodb',
    name: 'MongoDB',
    category: 'Databases & Messaging',
    path: siMongodb.path,
    hex: siMongodb.hex,
    keywords: ['mongodb', 'mongo', 'nosql', 'database', 'mongoose', 'db'],
  },
  {
    id: 'tech-postgresql',
    name: 'PostgreSQL',
    category: 'Databases & Messaging',
    path: siPostgresql.path,
    hex: siPostgresql.hex,
    keywords: ['postgres', 'postgresql', 'sql', 'database', 'db'],
  },
  {
    id: 'tech-mysql',
    name: 'MySQL',
    category: 'Databases & Messaging',
    path: siMysql.path,
    hex: siMysql.hex,
    keywords: ['mysql', 'sql', 'database', 'db'],
  },
  {
    id: 'tech-redis',
    name: 'Redis',
    category: 'Databases & Messaging',
    path: siRedis.path,
    hex: siRedis.hex,
    keywords: ['redis', 'cache', 'memory', 'pubsub', 'db'],
  },
  {
    id: 'tech-sqlite',
    name: 'SQLite',
    category: 'Databases & Messaging',
    path: siSqlite.path,
    hex: siSqlite.hex,
    darkMono: true,
    keywords: ['sqlite', 'sql', 'embedded', 'database', 'db'],
  },
  {
    id: 'tech-firebase',
    name: 'Firebase',
    category: 'Databases & Messaging',
    path: siFirebase.path,
    hex: siFirebase.hex,
    keywords: ['firebase', 'firestore', 'auth', 'google', 'db'],
  },
  {
    id: 'tech-supabase',
    name: 'Supabase',
    category: 'Databases & Messaging',
    path: siSupabase.path,
    hex: siSupabase.hex,
    keywords: ['supabase', 'postgres', 'auth', 'backend', 'db'],
  },
  {
    id: 'tech-elastic',
    name: 'Elastic',
    category: 'Databases & Messaging',
    path: siElasticsearch.path,
    hex: siElasticsearch.hex,
    darkMono: true,
    keywords: ['elasticsearch', 'elastic', 'search', 'logs', 'db'],
  },
  {
    id: 'tech-kafka',
    name: 'Kafka',
    category: 'Databases & Messaging',
    path: siApachekafka.path,
    hex: siApachekafka.hex,
    darkMono: true,
    keywords: ['kafka', 'apache', 'queue', 'stream', 'events', 'broker'],
  },
  {
    id: 'tech-rabbitmq',
    name: 'RabbitMQ',
    category: 'Databases & Messaging',
    path: siRabbitmq.path,
    hex: siRabbitmq.hex,
    keywords: ['rabbitmq', 'amqp', 'queue', 'message', 'broker'],
  },
  {
    id: 'tech-mariadb',
    name: 'MariaDB',
    category: 'Databases & Messaging',
    path: siMariadb.path,
    hex: siMariadb.hex,
    darkMono: true,
    keywords: ['mariadb', 'sql', 'mysql', 'database', 'db'],
  },
  {
    id: 'tech-cassandra',
    name: 'Cassandra',
    category: 'Databases & Messaging',
    path: siApachecassandra.path,
    hex: siApachecassandra.hex,
    keywords: ['cassandra', 'apache', 'nosql', 'distributed', 'db'],
  },
  {
    id: 'tech-cockroachdb',
    name: 'CockroachDB',
    category: 'Databases & Messaging',
    path: siCockroachlabs.path,
    hex: siCockroachlabs.hex,
    keywords: ['cockroachdb', 'sql', 'distributed', 'database', 'db'],
  },
  {
    id: 'tech-influxdb',
    name: 'InfluxDB',
    category: 'Databases & Messaging',
    path: siInfluxdb.path,
    hex: siInfluxdb.hex,
    keywords: ['influxdb', 'timeseries', 'metrics', 'telemetry', 'db'],
  },
  {
    id: 'tech-neo4j',
    name: 'Neo4j',
    category: 'Databases & Messaging',
    path: siNeo4j.path,
    hex: siNeo4j.hex,
    keywords: ['neo4j', 'graph', 'cypher', 'database', 'db'],
  },
  {
    id: 'tech-clickhouse',
    name: 'ClickHouse',
    category: 'Databases & Messaging',
    path: siClickhouse.path,
    hex: siClickhouse.hex,
    badgeBg: '#0f172a',
    keywords: ['clickhouse', 'olap', 'analytics', 'warehouse', 'db'],
  },
  {
    id: 'tech-appwrite',
    name: 'Appwrite',
    category: 'Databases & Messaging',
    path: siAppwrite.path,
    hex: siAppwrite.hex,
    keywords: ['appwrite', 'baas', 'auth', 'database', 'storage'],
  },

  // Cloud, DevOps & Tools
  {
    id: 'tech-docker',
    name: 'Docker',
    category: 'Cloud, DevOps & Tools',
    path: siDocker.path,
    hex: siDocker.hex,
    keywords: ['docker', 'container', 'devops', 'image'],
  },
  {
    id: 'tech-kubernetes',
    name: 'Kubernetes',
    category: 'Cloud, DevOps & Tools',
    path: siKubernetes.path,
    hex: siKubernetes.hex,
    keywords: ['kubernetes', 'k8s', 'cluster', 'orchestration', 'cloud'],
  },
  {
    id: 'tech-gcp',
    name: 'Google Cloud',
    category: 'Cloud, DevOps & Tools',
    path: siGooglecloud.path,
    hex: siGooglecloud.hex,
    keywords: ['gcp', 'google cloud', 'cloud', 'infra'],
  },
  {
    id: 'tech-cloudflare',
    name: 'Cloudflare',
    category: 'Cloud, DevOps & Tools',
    path: siCloudflare.path,
    hex: siCloudflare.hex,
    keywords: ['cloudflare', 'cdn', 'dns', 'edge', 'waf', 'workers'],
  },
  {
    id: 'tech-vercel',
    name: 'Vercel',
    category: 'Cloud, DevOps & Tools',
    path: siVercel.path,
    hex: siVercel.hex,
    darkMono: true,
    keywords: ['vercel', 'hosting', 'deploy', 'edge', 'nextjs'],
  },
  {
    id: 'tech-git',
    name: 'Git',
    category: 'Cloud, DevOps & Tools',
    path: siGit.path,
    hex: siGit.hex,
    keywords: ['git', 'vcs', 'branch', 'commit'],
  },
  {
    id: 'tech-github',
    name: 'GitHub',
    category: 'Cloud, DevOps & Tools',
    path: siGithub.path,
    hex: siGithub.hex,
    darkMono: true,
    keywords: ['github', 'repo', 'ci', 'actions', 'git'],
  },
  {
    id: 'tech-linux',
    name: 'Linux',
    category: 'Cloud, DevOps & Tools',
    path: siLinux.path,
    hex: siLinux.hex,
    badgeBg: '#0f172a',
    keywords: ['linux', 'ubuntu', 'os', 'server', 'shell'],
  },
  {
    id: 'tech-nginx',
    name: 'NGINX',
    category: 'Cloud, DevOps & Tools',
    path: siNginx.path,
    hex: siNginx.hex,
    keywords: ['nginx', 'proxy', 'load balancer', 'gateway', 'web server'],
  },
  {
    id: 'tech-postman',
    name: 'Postman',
    category: 'Cloud, DevOps & Tools',
    path: siPostman.path,
    hex: siPostman.hex,
    keywords: ['postman', 'api', 'rest', 'testing'],
  },
  {
    id: 'tech-npm',
    name: 'npm',
    category: 'Cloud, DevOps & Tools',
    path: siNpm.path,
    hex: siNpm.hex,
    keywords: ['npm', 'package', 'node', 'registry', 'library'],
  },
  {
    id: 'tech-terraform',
    name: 'Terraform',
    category: 'Cloud, DevOps & Tools',
    path: siTerraform.path,
    hex: siTerraform.hex,
    keywords: ['terraform', 'iac', 'infrastructure', 'cloud', 'devops'],
  },
  {
    id: 'tech-ansible',
    name: 'Ansible',
    category: 'Cloud, DevOps & Tools',
    path: siAnsible.path,
    hex: siAnsible.hex,
    keywords: ['ansible', 'automation', 'devops', 'provisioning'],
  },
  {
    id: 'tech-jenkins',
    name: 'Jenkins',
    category: 'Cloud, DevOps & Tools',
    path: siJenkins.path,
    hex: siJenkins.hex,
    keywords: ['jenkins', 'ci', 'cd', 'pipeline', 'build'],
  },
  {
    id: 'tech-ghactions',
    name: 'GH Actions',
    category: 'Cloud, DevOps & Tools',
    path: siGithubactions.path,
    hex: siGithubactions.hex,
    keywords: ['github actions', 'cicd', 'workflow', 'automation'],
  },
  {
    id: 'tech-gitlab',
    name: 'GitLab',
    category: 'Cloud, DevOps & Tools',
    path: siGitlab.path,
    hex: siGitlab.hex,
    keywords: ['gitlab', 'git', 'repo', 'ci', 'devops'],
  },
  {
    id: 'tech-bitbucket',
    name: 'Bitbucket',
    category: 'Cloud, DevOps & Tools',
    path: siBitbucket.path,
    hex: siBitbucket.hex,
    keywords: ['bitbucket', 'git', 'atlassian', 'repo'],
  },
  {
    id: 'tech-render',
    name: 'Render',
    category: 'Cloud, DevOps & Tools',
    path: siRender.path,
    hex: siRender.hex,
    darkMono: true,
    keywords: ['render', 'hosting', 'deploy', 'paas', 'cloud'],
  },
  {
    id: 'tech-netlify',
    name: 'Netlify',
    category: 'Cloud, DevOps & Tools',
    path: siNetlify.path,
    hex: siNetlify.hex,
    darkMono: true,
    keywords: ['netlify', 'hosting', 'deploy', 'jamstack', 'edge'],
  },
  {
    id: 'tech-railway',
    name: 'Railway',
    category: 'Cloud, DevOps & Tools',
    path: siRailway.path,
    hex: siRailway.hex,
    darkMono: true,
    keywords: ['railway', 'hosting', 'deploy', 'cloud', 'infra'],
  },
  {
    id: 'tech-cfworkers',
    name: 'CF Workers',
    category: 'Cloud, DevOps & Tools',
    path: siCloudflareworkers.path,
    hex: siCloudflareworkers.hex,
    keywords: ['cloudflare workers', 'edge', 'serverless', 'compute'],
  },
  {
    id: 'tech-apache',
    name: 'Apache HTTP',
    category: 'Cloud, DevOps & Tools',
    path: siApache.path,
    hex: siApache.hex,
    keywords: ['apache', 'httpd', 'web server', 'proxy'],
  },
  {
    id: 'tech-caddy',
    name: 'Caddy',
    category: 'Cloud, DevOps & Tools',
    path: siCaddy.path,
    hex: siCaddy.hex,
    keywords: ['caddy', 'reverse proxy', 'tls', 'https', 'server'],
  },
  {
    id: 'tech-traefik',
    name: 'Traefik',
    category: 'Cloud, DevOps & Tools',
    path: siTraefikproxy.path,
    hex: siTraefikproxy.hex,
    keywords: ['traefik', 'ingress', 'proxy', 'gateway', 'kubernetes'],
  },
  {
    id: 'tech-prometheus',
    name: 'Prometheus',
    category: 'Cloud, DevOps & Tools',
    path: siPrometheus.path,
    hex: siPrometheus.hex,
    keywords: ['prometheus', 'monitoring', 'metrics', 'observability'],
  },
  {
    id: 'tech-grafana',
    name: 'Grafana',
    category: 'Cloud, DevOps & Tools',
    path: siGrafana.path,
    hex: siGrafana.hex,
    keywords: ['grafana', 'dashboard', 'metrics', 'logs', 'observability'],
  },
  {
    id: 'tech-sentry',
    name: 'Sentry',
    category: 'Cloud, DevOps & Tools',
    path: siSentry.path,
    hex: siSentry.hex,
    keywords: ['sentry', 'error tracking', 'apm', 'monitoring'],
  },
  {
    id: 'tech-figma',
    name: 'Figma',
    category: 'Cloud, DevOps & Tools',
    path: siFigma.path,
    hex: siFigma.hex,
    keywords: ['figma', 'design', 'ui', 'ux', 'wireframe', 'prototype'],
  },
  {
    id: 'tech-swagger',
    name: 'Swagger',
    category: 'Cloud, DevOps & Tools',
    path: siSwagger.path,
    hex: siSwagger.hex,
    badgeBg: '#0f172a',
    keywords: ['swagger', 'openapi', 'api', 'docs', 'rest'],
  },
  {
    id: 'tech-pnpm',
    name: 'pnpm',
    category: 'Cloud, DevOps & Tools',
    path: siPnpm.path,
    hex: siPnpm.hex,
    keywords: ['pnpm', 'package', 'node', 'monorepo'],
  },
  {
    id: 'tech-yarn',
    name: 'Yarn',
    category: 'Cloud, DevOps & Tools',
    path: siYarn.path,
    hex: siYarn.hex,
    keywords: ['yarn', 'package', 'node', 'javascript'],
  },
  {
    id: 'tech-webpack',
    name: 'Webpack',
    category: 'Cloud, DevOps & Tools',
    path: siWebpack.path,
    hex: siWebpack.hex,
    badgeBg: '#0f172a',
    keywords: ['webpack', 'bundler', 'build', 'javascript'],
  },
  {
    id: 'tech-eslint',
    name: 'ESLint',
    category: 'Cloud, DevOps & Tools',
    path: siEslint.path,
    hex: siEslint.hex,
    keywords: ['eslint', 'linter', 'code quality', 'typescript', 'js'],
  },

  // AI & SaaS Services
  {
    id: 'tech-gemini',
    name: 'Gemini AI',
    category: 'AI & SaaS Services',
    path: siGooglegemini.path,
    hex: siGooglegemini.hex,
    keywords: ['gemini', 'google', 'ai', 'llm', 'genai'],
  },
  {
    id: 'tech-anthropic',
    name: 'Anthropic',
    category: 'AI & SaaS Services',
    path: siAnthropic.path,
    hex: siAnthropic.hex,
    darkMono: true,
    keywords: ['anthropic', 'claude', 'ai', 'llm', 'agent'],
  },
  {
    id: 'tech-huggingface',
    name: 'Hugging Face',
    category: 'AI & SaaS Services',
    path: siHuggingface.path,
    hex: siHuggingface.hex,
    badgeBg: '#0f172a',
    keywords: ['huggingface', 'transformers', 'ml', 'models', 'ai'],
  },
  {
    id: 'tech-langchain',
    name: 'LangChain',
    category: 'AI & SaaS Services',
    path: siLangchain.path,
    hex: siLangchain.hex,
    badgeBg: '#0f172a',
    keywords: ['langchain', 'rag', 'agents', 'llm', 'ai'],
  },
  {
    id: 'tech-ollama',
    name: 'Ollama',
    category: 'AI & SaaS Services',
    path: siOllama.path,
    hex: siOllama.hex,
    darkMono: true,
    keywords: ['ollama', 'local llm', 'inference', 'ai'],
  },
  {
    id: 'tech-auth0',
    name: 'Auth0',
    category: 'AI & SaaS Services',
    path: siAuth0.path,
    hex: siAuth0.hex,
    keywords: ['auth0', 'oauth', 'sso', 'jwt', 'authentication'],
  },
  {
    id: 'tech-jwt',
    name: 'JWT',
    category: 'AI & SaaS Services',
    path: siJsonwebtokens.path,
    hex: siJsonwebtokens.hex,
    darkMono: true,
    keywords: ['jwt', 'token', 'auth', 'security', 'session'],
  },
  {
    id: 'tech-stripe',
    name: 'Stripe',
    category: 'AI & SaaS Services',
    path: siStripe.path,
    hex: siStripe.hex,
    keywords: ['stripe', 'payments', 'billing', 'checkout', 'webhook'],
  },
];

export const TECH_ICON_BY_ID: Record<TechShapeId, TechIconEntry> = TECH_ICONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TechShapeId, TechIconEntry>
);

interface BuildCardOptions {
  x: number;
  y: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

/**
 * Renders a technology or library icon as a clean connectable Architecture Card node
 * containing a crisp vector brand badge and editable title (+ optional sublabel).
 */
export function createTechArchitectureCard(
  spec: TechIconEntry,
  {
    x,
    y,
    fill = 'transparent',
    stroke = '#6366f1',
    strokeWidth = 2,
    label: customLabel,
    sublabel,
  }: BuildCardOptions
): FabricObject {
  const cardFill = fill === 'transparent' ? '#ffffff' : fill;
  const titleText = (customLabel ?? spec.name).trim() || spec.name;
  const cleanSub = sublabel?.trim();

  const cardWidth = cleanSub ? 172 : 152;
  const textWidth = cleanSub ? 152 : 132;
  const titleFontSize = cleanSub
    ? titleText.length > 17
      ? 11.5
      : 12.5
    : titleText.length > 16
      ? 11.5
      : 13;

  const badgeTop = cleanSub ? -25 : -15;
  const titleObj = new Textbox(titleText, {
    id: nanoid(8),
    left: 0,
    top: 29,
    width: textWidth,
    fontSize: titleFontSize,
    fontWeight: '700',
    fontFamily: 'Plus Jakarta Sans',
    fill: '#0f172a',
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    preserveFill: true,
  } as any);

  let cardHeight = 108;
  let shiftY = 0;
  let subObj: Textbox | null = null;

  if (cleanSub) {
    subObj = new Textbox(cleanSub, {
      id: nanoid(8),
      left: 0,
      top: 40,
      width: textWidth,
      fontSize: 10.5,
      fontWeight: '500',
      fontFamily: 'Plus Jakarta Sans',
      fill: '#64748b',
      textAlign: 'center',
      originX: 'center',
      originY: 'center',
      preserveFill: true,
    } as any);

    const titleH = titleObj.height || 15;
    const subH = subObj.height || 13;
    const titleTop = badgeTop + 26 + 10 + titleH / 2;
    const subTop = titleTop + titleH / 2 + 5 + subH / 2;
    const contentTop = badgeTop - 26 - 12;
    const contentBottom = subTop + subH / 2 + 12;

    cardHeight = Math.max(124, Math.ceil(contentBottom - contentTop));
    // Re-center vertically so content stays balanced around local y = 0
    shiftY = -(contentTop + contentBottom) / 2;

    titleObj.set({ top: titleTop + shiftY });
    subObj.set({ top: subTop + shiftY });
  }

  const cardBg = new Rect({
    id: nanoid(8),
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width: cardWidth,
    height: cardHeight,
    rx: 12,
    ry: 12,
    fill: cardFill,
    stroke,
    strokeWidth,
    strokeUniform: true,
  } as any);

  const iconBadge = new Rect({
    id: nanoid(8),
    left: 0,
    top: badgeTop + shiftY,
    originX: 'center',
    originY: 'center',
    width: 52,
    height: 52,
    rx: 12,
    ry: 12,
    fill: spec.badgeBg || '#f1f5f9',
    stroke: 'transparent',
    strokeWidth: 0,
    preserveFill: true,
    isRough: false,
  } as any);

  const logoPath = new FabricPath(spec.path, {
    id: nanoid(8),
    left: 0,
    top: badgeTop + shiftY,
    originX: 'center',
    originY: 'center',
    fill: `#${spec.hex}`,
    stroke: 'transparent',
    strokeWidth: 0,
    preserveFill: true,
    isRough: false,
  } as any);

  const maxIconDim = 32;
  const pathScale = maxIconDim / Math.max(logoPath.width || 24, logoPath.height || 24);
  logoPath.set({
    scaleX: pathScale,
    scaleY: pathScale,
    left: 0,
    top: badgeTop + shiftY,
  });

  const children: FabricObject[] = subObj
    ? [cardBg, iconBadge, logoPath, titleObj, subObj]
    : [cardBg, iconBadge, logoPath, titleObj];

  const group = new Group(children, {
    id: nanoid(8),
    left: x,
    top: y,
    originX: 'center',
    originY: 'center',
    isCompoundShape: true,
    subTargetCheck: true,
  } as any);

  group.setCoords();
  return group;
}
