import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import styles from './LoginPage.module.css'
import logoSrc from '../../assets/logo.svg'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { loginSchema } from '../../utils/validators'
import { loginWithPassword } from '../../services/auth.service'
import { useToast } from '../../hooks/useToast'

interface LoginFormData {
  email: string
  password: string
}

export default function LoginPage() {
  const { toast } = useToast()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    try {
      await loginWithPassword(data.email, data.password)
      window.location.assign('/pixels')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed'
      toast(message, 'danger')
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.brandPanel}>
        <div className={styles.brandGlow} />
        <img src={logoSrc} alt="Pulsr" className={styles.logo} />
        <p className={styles.tagline}>
          Turn anonymous website visitors into identified leads automatically.
        </p>
      </div>

      <div className={styles.formPanel}>
        <div className={styles.formCard}>
          <h1 className={styles.formTitle}>Sign in</h1>
          <p className={styles.formSub}>Use your admin credentials to access Pulsr.</p>
          <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
            <Input
              label="Email"
              type="email"
              placeholder="admin@company.com"
              autoFocus
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" variant="primary" loading={isSubmitting}>
              Sign in
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
