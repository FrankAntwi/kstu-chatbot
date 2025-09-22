# KSTU Student Academic Inquiry Chatbot

A comprehensive AI-powered chatbot system for Kumasi Technical University (KSTU) that provides students, staff, and visitors with instant access to university information through dual-platform deployment: website integration and QR code-accessible mobile interfaces.

## 🚀 Features

- **Dual-Platform Access**: Website widget and QR code mobile interfaces
- **AI-Powered Responses**: Anthropic Claude 3.5 Sonnet integration (via `@anthropic-ai/sdk`) with fallback mechanisms
- **Real-time Communication**: Socket.io for instant messaging
- **Knowledge Base**: Automated web scraping and manual content curation
- **Location-Aware**: QR codes provide location-specific information
- **Progressive Web App**: Mobile-optimized experience
- **Analytics**: Usage tracking and performance monitoring
- **Multi-language Support**: English with extensibility for local languages

## 🏗️ Architecture

### Technology Stack

- **Frontend**: React.js with TypeScript, Socket.io-client
- **Backend**: Node.js with Express, Socket.io
- **Database**: MongoDB for all data storage
- **AI**: Anthropic Claude 3.5 Sonnet with intelligent fallbacks
- **Scraping**: Cheerio and Axios for content updates
- **Deployment**: Docker containers with Nginx reverse proxy

### System Components

- **Chat Service**: Real-time conversation handling
- **Knowledge Service**: Content management and retrieval
- **AI Service**: Natural language processing and response generation (Claude 3.5 Sonnet)
- **Scraping Service**: Automated content updates from KSTU sources
- **Analytics Service**: Usage tracking and metrics

## 📦 Installation

### Prerequisites

- Node.js 18+
- MongoDB 7.0+
- Docker (for containerized deployment)
- Anthropic API key

### Local Development Setup

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd kstu-chatbot
   ```

2. **Backend Setup**

   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Frontend Setup**

   ```bash
   cd frontend
   npm install
   ```

4. **Database Setup**

   ```bash
   # Start MongoDB locally or use MongoDB Atlas
   # Update MONGODB_URI in backend/.env
   ```

5. **Populate Knowledge Base**

   ```bash
   cd backend
   npm run populate
   ```

6. **Start Development Servers**

   ```bash
   # Terminal 1 - Backend
   cd backend
   npm run dev

   # Terminal 2 - Frontend
   cd frontend
   npm run dev
   ```

### Docker Deployment

1. **Configure Environment**

   ```bash
   cp backend/.env.example backend/.env
   # Edit backend/.env with production values
   ```

2. **Deploy with Docker Compose**

   ```bash
   cd deployment
   docker-compose up -d
   ```

3. **Initialize Knowledge Base**
   ```bash
   docker-compose exec backend npm run populate
   ```

## 🔧 Configuration

### Environment Variables

**Backend (.env)**

```env
MONGODB_URI=mongodb://localhost:27017/kstu-chatbot
ANTHROPIC_API_KEY=your_anthropic_api_key_here
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

### Anthropic API Setup

1. Get API key from `https://console.anthropic.com`
2. Add to backend/.env file as `ANTHROPIC_API_KEY`
3. Monitor usage and set billing limits in the Anthropic console

## 📱 Usage

### Website Integration

The chatbot appears as a floating widget on any webpage:

```html
<!-- Add to your website -->
<script src="https://your-domain.com/widget.js"></script>
```

### QR Code Access

1. Generate QR codes linking to: `https://your-domain.com/qr?location=LOCATION_NAME`
2. Print and install around campus
3. Users scan to access location-specific assistance

### Sample Questions

- "What is KSTU?"
- "Where is the library?"
- "How do I apply for admission?"
- "What are the cafeteria hours?"
- "How do I register for courses?"

## 🗂️ Project Structure

```
kstu-chatbot/
├── backend/                 # Node.js backend
│   ├── models/             # MongoDB schemas
│   ├── services/           # Business logic
│   ├── scripts/            # Utility scripts
│   └── server.js           # Main server file
├── frontend/               # React frontend
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── pages/          # Page components
│   │   └── App.tsx         # Main app component
│   └── public/             # Static assets
├── deployment/             # Docker configuration
├── qr-codes/              # QR code documentation
└── architecture.md        # System architecture
```

## 🔍 API Endpoints

### REST API

- `GET /api/health` - Health check
- `GET /api/knowledge/search` - Search knowledge base
- `POST /api/knowledge` - Add knowledge entry
- `GET /api/analytics/summary` - Usage analytics

### WebSocket Events

- `join_session` - Initialize chat session
- `send_message` - Send user message
- `receive_message` - Receive bot response

## 📊 Analytics & Monitoring

The system tracks:

- Message volume and response times
- User engagement patterns
- Knowledge base effectiveness
- Platform usage distribution
- Error rates and system health

Access analytics via:

```bash
curl http://localhost:3001/api/analytics/summary
```

## 🛠️ Development

### Adding New Knowledge

1. **Manual Entry**: Use the knowledge API or admin interface
2. **Automated Scraping**: Configure new sources in `scrapingService.js`
3. **Bulk Import**: Use the populate script with custom data

### Extending Functionality

- **New Languages**: Add translation services to `aiService.js`
- **Custom Integrations**: Extend services for KSTU systems
- **Enhanced Analytics**: Add custom tracking events

### Testing

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

## 🚀 Deployment Options

### Cloud Platforms

- **Vercel/Netlify**: Frontend deployment
- **Heroku/Railway**: Backend deployment
- **MongoDB Atlas**: Database hosting
- **DigitalOcean**: Full-stack deployment

### Self-Hosted

- Use provided Docker configuration
- Configure reverse proxy (Nginx)
- Set up SSL certificates
- Monitor with tools like PM2

## 🔒 Security

- Environment variables for sensitive data
- Input validation and sanitization
- Rate limiting on API endpoints
- CORS configuration
- Regular security updates

## 📈 Performance

- Response caching for common queries
- Database indexing for fast searches
- CDN for static assets
- Horizontal scaling with load balancers
- Monitoring and alerting

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:

- Create an issue on GitHub
- Contact the development team
- Check the documentation in `/docs`

## 🎯 Roadmap

- [ ] Multi-language support (Twi, French)
- [ ] Voice interaction capabilities
- [ ] Integration with KSTU student portal
- [ ] Advanced analytics dashboard
- [ ] Mobile app development
- [ ] AI model fine-tuning with KSTU-specific data

---

**Built with ❤️ for Kumasi Technical University**
