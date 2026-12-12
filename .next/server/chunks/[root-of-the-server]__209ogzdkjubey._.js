(()=>{"use strict";module.exports=[18520,a=>{return a.a(async(b,c)=>{try{var d=await a.y("@libsql/client-6da938047d5fc1cd");a.n(d),c()}catch(a){c(a)}},!0)},80998,a=>{return a.a(async(b,c)=>{try{var d=a.i(18520),e=b([d]);[d]=e.then?(await e)():e;let f=null,g=!1;a.s(["f",0,async function(){if(!f){let a=(process.env.TURSO_DATABASE_URL||"file:pirantireka.db").trim(),b=process.env.TURSO_AUTH_TOKEN?.trim();f=(0,d.createClient)({url:a,...b?{authToken:b}:{}})}if(!g){await f.batch([`CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          role TEXT NOT NULL,
          info TEXT NOT NULL,
          session TEXT DEFAULT "",
          pin TEXT NOT NULL
        )`,`CREATE TABLE IF NOT EXISTS config (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          portalName TEXT NOT NULL,
          schoolName TEXT NOT NULL,
          contactEmail TEXT NOT NULL,
          announcement TEXT NOT NULL
        )`,`CREATE TABLE IF NOT EXISTS news (
          id TEXT PRIMARY KEY,
          category TEXT NOT NULL,
          title TEXT NOT NULL,
          date TEXT NOT NULL,
          author TEXT NOT NULL,
          image TEXT,
          content TEXT NOT NULL,
          createdAt INTEGER NOT NULL
        )`,`CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          subject TEXT NOT NULL,
          title TEXT NOT NULL,
          targetClass TEXT NOT NULL,
          deadline TEXT NOT NULL,
          description TEXT NOT NULL,
          createdAt INTEGER NOT NULL
        )`,`CREATE TABLE IF NOT EXISTS submissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          taskId TEXT NOT NULL,
          studentId TEXT NOT NULL,
          studentName TEXT NOT NULL,
          studentClass TEXT NOT NULL,
          fileName TEXT NOT NULL,
          fileUrl TEXT,
          link TEXT,
          note TEXT,
          submittedAt TEXT NOT NULL,
          grade TEXT,
          UNIQUE(taskId, studentId)
        )`],"write");let a=await f.execute("SELECT COUNT(*) as count FROM users");0===Number(a.rows[0]?.count||0)&&await f.batch([{sql:"INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",args:["ADM-TKJ","Admin Lab TKJ","admin","Administrator","","hilally11"]},{sql:"INSERT INTO users (id, name, role, info, session, pin) VALUES (?, ?, ?, ?, ?, ?)",args:["1988041201","Guru Produktif TKJ","guru","Guru Administrasi Sistem Jaringan","","1234"]}],"write"),g=!0}return f}]),c()}catch(a){c(a)}},!1)}];})()

//# sourceMappingURL=%5Broot-of-the-server%5D__209ogzdkjubey._.js.map