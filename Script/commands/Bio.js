module.exports.config = {
        name: "bio",
        version: "1.0.0",
        hasPermssion: 2,
        credits: "𝐂𝐘𝐁𝐄𝐑 ☢️_𖣘 -𝐁𝐎𝐓 ⚠️ 𝑻𝑬𝑨𝑴_ ☢️",
        description: "تغيير البايو بتاع البوت",
        commandCategory: "admin",
        usages: "bio [text]",
  cooldowns: 5
  
}
  
  module.exports.run = async ({ api, event, global, args, permssion, utils, client, Users }) => {
    api.changeBio(args.join(" "), (e) => {
      if(e) api.sendMessage("حصل مشكلة يا معلم 😅: " + e, event.threadID); return api.sendMessage("تمام! اتغير البايو بتاع البوت لـ:\n"+args.join(" "), event.threadID, event.messgaeID)
    }
    )
  }