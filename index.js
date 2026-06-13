const { Client, GatewayIntentBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ]
});

// === ⚙️ НАСТРОЙКИ СЕРВЕРА (Вставь свои ID) ===
const APPLICATION_CHANNEL_ID = '1515263369085714453'; // Сюда ID канала #набор-в-модеры
const MODERATOR_ROLE_ID = '1515262665763717190';     // Сюда ID роли Модератора

// Вопросы для кандидатов
const questions = [
    "1. Сколько тебе полных лет?",
    "2. Был ли у тебя опыт модерации на других серверах?",
    "3. Что ты сделаешь, если участник канала начнет сильно спамить в общем чате?",
    "4. Какое наказание положено по нашему правилу 2.0 и 1.0 за плохие шутки?",
    "5. Сколько времени в день ты готов следить за порядком?"
];

const activeApplications = new Map();

client.once('ready', async () => {
    console.log(`🤖 Робот-приемщик ${client.user.tag} успешно запущен!`);

    const channel = await client.channels.fetch(APPLICATION_CHANNEL_ID).catch(() => null);
    if (channel) {
        const messages = await channel.messages.fetch({ limit: 10 });
        const botMessage = messages.find(m => m.author.id === client.user.id);
        
        if (!botMessage) {
            const embed = new EmbedBuilder()
                .setTitle('🛠️ Набор в команду модераторов')
                .setDescription('Хочешь помогать серверу, следить за порядком и тебе больше 10 лет? Попробуй пройти наш опрос! Нажми на кнопку ниже, и бот напишет тебе в личку.')
                .setColor('#00ffcc');

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('start_app')
                    .setLabel('Подать заявку')
                    .setStyle(ButtonStyle.Success)
            );

            await channel.send({ embeds: [embed], components: [row] });
        }
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;

    if (interaction.customId === 'start_app') {
        if (activeApplications.has(interaction.user.id)) {
            return interaction.reply({ content: '❌ Ты уже заполняешь анкету! Проверь личку от бота.', ephemeral: true });
        }

        try {
            await interaction.user.send("Привет! Давай проверим, подходишь ли ты в модераторы. Ответь на первый вопрос:\n" + questions[0]);
            activeApplications.set(interaction.user.id, { step: 0, answers: [] });
            await interaction.reply({ content: '📨 Бот написал тебе в личку! Отвечай прямо туда.', ephemeral: true });
        } catch (error) {
            await interaction.reply({ content: '❌ Открой личные сообщения в настройках Дискорда, чтобы бот мог написать!', ephemeral: true });
        }
    }

    if (interaction.customId.startsWith('approve_') || interaction.customId.startsWith('deny_')) {
        if (!interaction.member.permissions.has('Administrator')) {
            return interaction.reply({ content: '❌ Эй, кнопки управления только для Создателя сервера!', ephemeral: true });
        }

        const [action, userId] = interaction.customId.split('_');
        const targetMember = await interaction.guild.members.fetch(userId).catch(() => null);
        const oldEmbed = interaction.message.embeds[0];
        const updatedEmbed = EmbedBuilder.from(oldEmbed);

        if (action === 'approve') {
            updatedEmbed.setColor('#43b581').setTitle('✅ Заявка Одобрена Создателем!');
            if (targetMember) {
                await targetMember.roles.add(MODERATOR_ROLE_ID).catch(() => null);
                await targetMember.send(`🎉 Поздравляем! Твоя заявка на сервере **${interaction.guild.name}** одобрена. Тебе выдана роль Модератора!`).catch(() => null);
            }
        } else {
            updatedEmbed.setColor('#f04747').setTitle('❌ Заявка Отклонена');
            if (targetMember) {
                await targetMember.send(`Сорян, твоя заявка на модератора на сервере **${interaction.guild.name}** была отклонена.`).catch(() => null);
            }
        }

        await interaction.update({ embeds: [updatedEmbed], components: [] });
    }
});

client.on('messageCreate', async (message) => {
    if (message.guild || message.author.bot) return;

    const app = activeApplications.get(message.author.id);
    if (!app) return;

    app.answers.push(message.content);
    app.step++;

    if (app.step < questions.length) {
        await message.author.send(questions[app.step]);
    } else {
        await message.author.send("👍 Отлично! Твоя анкета отправлена в общий канал на рассмотрение.");
        
        const guild = client.guilds.cache.first();
        const channel = await guild.channels.fetch(APPLICATION_CHANNEL_ID).catch(() => null);

        if (channel) {
            const appEmbed = new EmbedBuilder()
                .setTitle(`📝 Новая заявка на модератора от ${message.author.username}`)
                .setColor('#ffcc00')
                .setThumbnail(message.author.displayAvatarURL())
                .setFooter({ text: `ID: ${message.author.id}` });

            questions.forEach((q, index) => {
                appEmbed.addFields({ name: q, value: app.answers[index] || 'Нет ответа' });
            });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`approve_${message.author.id}`)
                    .setLabel('Принять')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId(`deny_${message.author.id}`)
                    .setLabel('Отклонить')
                    .setStyle(ButtonStyle.Danger)
            );

            await channel.send({ embeds: [appEmbed], components: [row] });
        }

        activeApplications.delete(message.author.id);
    }
});

// СЮДА ВСТАВЛЯЙ СВОЙ НОВЫЙ ТОКЕН, КОТОРЫЙ ТЫ СБРОСИЛ
client.login(process.env.DISCORD_TOKEN)