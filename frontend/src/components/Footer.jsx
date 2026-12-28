import { useStore } from '../context/StoreContext.jsx'

function Footer() {
  const { t } = useStore()

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p>{t('footer.copyright')}</p>
        <ul className="footer-links">
          <li><a href="#">{t('footer.shipping')}</a></li>
          <li><a href="#">{t('footer.returns')}</a></li>
          <li><a href="#">{t('footer.privacy')}</a></li>
          <li><a href="#">{t('footer.contact')}</a></li>
        </ul>
      </div>
    </footer>
  )
}

export default Footer
