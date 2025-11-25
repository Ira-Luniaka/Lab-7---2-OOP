const express = require('express');
const path = require('path');
const http = require('http');
const WebSocket = require('ws');
const PORT = 3000;

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname)));

let currentRate = 100;
const clientsBalances = new Map();

function broadcast(data) {
    const jsonMessage = JSON.stringify(data);
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(jsonMessage);
        }
    });
}

function startRateSimulation() {
    setInterval(() => {
        const change = Math.floor(Math.random() * 11) - 5; 
        currentRate = Math.max(1, currentRate + change); 
        
        console.log(`Курс оновлено: ${currentRate} USD`);

        broadcast({ type: 'RATE_UPDATE', rate: currentRate });
    }, 3000);
}

wss.on('connection', function connection(ws) {
    console.log('Новий клієнт підключився до WebSocket.');
    
    clientsBalances.set(ws, { usd: 300, crypto: 0 });

    ws.send(JSON.stringify({ 
        type: 'INITIAL_DATA', 
        rate: currentRate,
        balance: clientsBalances.get(ws)
    }));

    ws.on('message', function incoming(message) {
        const data = JSON.parse(message);
        console.log('Отримано від клієнта:', data);

        const clientBalance = clientsBalances.get(ws);
        
        if (data.type === 'BUY') {
            if (clientBalance.usd >= currentRate) {
                clientBalance.usd -= currentRate;
                clientBalance.crypto += 1;
                console.log('BUY виконано. Новий баланс:', clientBalance);
            } else {
                return ws.send(JSON.stringify({ type: 'ERROR', message: 'Недостатньо USD для покупки.' }));
            }
        } else if (data.type === 'SELL') {
            if (clientBalance.crypto >= 1) {
                clientBalance.crypto -= 1;
                clientBalance.usd += currentRate;
                console.log('SELL виконано. Новий баланс:', clientBalance);
            } else {
                return ws.send(JSON.stringify({ type: 'ERROR', message: 'Недостатньо криптовалюти для продажу.' }));
            }
        }
        
        ws.send(JSON.stringify({ type: 'BALANCE_UPDATE', balance: clientBalance }));
    });

    ws.on('close', () => {
        clientsBalances.delete(ws);
        console.log('Клієнт відключився. Залишилось клієнтів: ' + wss.clients.size);
    });
});

startRateSimulation();

server.listen(PORT, () => {
    console.log(`Сервер біржі працює на http://localhost:${PORT}`);
});
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'exchange.html')); 
});